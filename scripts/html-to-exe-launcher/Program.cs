using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Management;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("HTML App")]
[assembly: AssemblyProduct("TryTools HTML to EXE")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace HtmlAppLauncher
{
    /// <summary>
    /// The small Windows part of an app made with the HTML to EXE tool.
    /// It reads the website ZIP from the end of its own file, extracts it once
    /// to the user's app data folder, serves it on 127.0.0.1 and opens it in a
    /// clean app window (Google Chrome or Microsoft Edge in app mode).
    ///
    /// The app data folder is kept, so the page keeps its data between launches.
    /// The local server only answers requests that carry a secret session cookie.
    /// The first request opens the app through a one-time start link.
    ///
    /// Test switches (no window opens):
    ///   --check &lt;file&gt;  extract the payload, make first-run shortcuts and write the index.html path
    ///   --serve &lt;file&gt;  extract, start the local server and write its open link to the file
    ///   --reset [file]  delete the extracted app and its profile, write "ok" to the file if given
    /// </summary>
    static class Program
    {
        private static readonly byte[] Magic = Encoding.ASCII.GetBytes("HTMLEXE1");
        private const int FooterSize = 24;
        private static volatile bool _running = true;
        private static TcpListener _listener;
        private static string _rootDir;
        private static string _entryFile;
        private static string _hash;
        private static string _token;
        private static AppConfig _config;
        private static bool _firstRun;

        private sealed class AppConfig
        {
            public string AppName = "My App";
            public int Width = 1100;
            public int Height = 760;
            public bool Fullscreen = false;
            public bool StartMenu = false;
            public bool Desktop = false;
        }

        [STAThread]
        private static int Main(string[] args)
        {
            Mutex mutex = null;
            bool ownsMutex = false;
            try
            {
                string mode = "";
                string reportFile = "";
                bool hasReport = false;
                for (int i = 0; i < args.Length; i++)
                {
                    if ((args[i] == "--check" || args[i] == "--serve") && i + 1 < args.Length)
                    {
                        mode = args[i].Substring(2);
                        reportFile = args[++i];
                        hasReport = true;
                    }
                    else if (args[i] == "--reset")
                    {
                        mode = "reset";
                        if (i + 1 < args.Length && !args[i + 1].StartsWith("--"))
                        {
                            reportFile = args[++i];
                            hasReport = true;
                        }
                    }
                }

                string self = Assembly.GetExecutingAssembly().Location;

                if (mode == "reset")
                {
                    long resetOffset;
                    long resetLength;
                    ReadFooter(self, out resetOffset, out resetLength);
                    string resetHash = HashPayload(self, resetOffset, resetLength);
                    string appsRoot = AppsRoot();
                    DeleteTree(Path.Combine(appsRoot, resetHash));
                    DeleteTree(Path.Combine(appsRoot, resetHash + "-profile"));
                    if (hasReport) File.WriteAllText(reportFile, "ok", Encoding.UTF8);
                    return 0;
                }

                _token = NewToken();
                PrepareApp(self, Path.GetFileNameWithoutExtension(self));

                if (_firstRun && (_config.StartMenu || _config.Desktop))
                {
                    CreateShortcuts(self, _config);
                }

                if (mode == "check")
                {
                    File.WriteAllText(reportFile, _entryFile, Encoding.UTF8);
                    return 0;
                }

                if (mode == "")
                {
                    /* Only one copy of an app runs at a time, so the profile and
                       the fixed local port are never shared by two windows. */
                    mutex = new Mutex(true, "Local\\TryToolsApp_" + _hash, out ownsMutex);
                    if (!ownsMutex) return 0;
                }

                StartServer();
                int port = ((IPEndPoint)_listener.LocalEndpoint).Port;
                string openUrl = "http://127.0.0.1:" + port.ToString(CultureInfo.InvariantCulture) +
                    "/__open/" + _token;

                if (mode == "serve")
                {
                    File.WriteAllText(reportFile, openUrl, Encoding.UTF8);
                    Thread.Sleep(Timeout.Infinite);
                    return 0;
                }

                string browser = FindBrowser();
                if (browser == null)
                {
                    MessageBox.Show(
                        "This app needs Microsoft Edge or Google Chrome to open its window.\n\nInstall one of them and try again.",
                        "Cannot open app",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error);
                    return 1;
                }

                string profile = Path.Combine(AppsRoot(), _hash + "-profile");
                Directory.CreateDirectory(profile);

                string arguments = "--app=\"" + openUrl + "\"" +
                    " --user-data-dir=\"" + profile + "\"" +
                    " --no-first-run --no-default-browser-check" +
                    " --window-size=" + _config.Width.ToString(CultureInfo.InvariantCulture) + "," +
                    _config.Height.ToString(CultureInfo.InvariantCulture);
                if (_config.Fullscreen) arguments += " --start-fullscreen";

                ProcessStartInfo info = new ProcessStartInfo();
                info.FileName = browser;
                info.Arguments = arguments;
                info.UseShellExecute = false;

                Process proc = Process.Start(info);
                if (proc != null)
                {
                    /* The window stays open until the browser process exits. */
                    proc.WaitForExit();
                }
                WaitForBrowserToClose(profile);
                return 0;
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Could not start this app.\n\n" + ex.Message,
                    "HTML App",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                return 1;
            }
            finally
            {
                if (mutex != null && ownsMutex)
                {
                    try
                    {
                        mutex.ReleaseMutex();
                    }
                    catch
                    {
                        /* The mutex was already released. */
                    }
                }
                StopServer();
            }
        }

        private static string NewToken()
        {
            byte[] bytes = new byte[16];
            using (RNGCryptoServiceProvider rng = new RNGCryptoServiceProvider())
            {
                rng.GetBytes(bytes);
            }
            StringBuilder text = new StringBuilder();
            foreach (byte b in bytes) text.Append(b.ToString("x2", CultureInfo.InvariantCulture));
            return text.ToString();
        }

        /* ------------------------------- payload ------------------------------- */

        private static string AppsRoot()
        {
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "TryToolsApps");
        }

        private static void ReadFooter(string self, out long zipOffset, out long zipLength)
        {
            using (FileStream fs = new FileStream(self, FileMode.Open, FileAccess.Read, FileShare.Read))
            {
                if (fs.Length < FooterSize) throw new Exception("This file is not an HTML app.");
                fs.Seek(-FooterSize, SeekOrigin.End);
                byte[] footer = new byte[FooterSize];
                ReadExactly(fs, footer, 0, FooterSize);
                for (int i = 0; i < Magic.Length; i++)
                {
                    if (footer[i] != Magic[i]) throw new Exception("This file is not an HTML app.");
                }
                zipOffset = BitConverter.ToInt64(footer, 8);
                zipLength = BitConverter.ToInt64(footer, 16);
                if (zipOffset < 0 || zipLength <= 0 || zipOffset + zipLength > fs.Length - FooterSize)
                {
                    throw new Exception("This app file is damaged.");
                }
            }
        }

        private static string HashPayload(string self, long offset, long length)
        {
            using (FileStream fs = new FileStream(self, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (SHA1 sha = SHA1.Create())
            {
                fs.Seek(offset, SeekOrigin.Begin);
                byte[] buffer = new byte[65536];
                long left = length;
                while (left > 0)
                {
                    int want = (int)Math.Min(buffer.Length, left);
                    int read = fs.Read(buffer, 0, want);
                    if (read <= 0) throw new Exception("This app file is damaged.");
                    sha.TransformBlock(buffer, 0, read, null, 0);
                    left -= read;
                }
                sha.TransformFinalBlock(new byte[0], 0, 0);
                StringBuilder text = new StringBuilder();
                foreach (byte b in sha.Hash) text.Append(b.ToString("x2", CultureInfo.InvariantCulture));
                return text.ToString().Substring(0, 16);
            }
        }

        private static void CopySlice(string self, long offset, long length, string destination)
        {
            using (FileStream input = new FileStream(self, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (FileStream output = new FileStream(destination, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                input.Seek(offset, SeekOrigin.Begin);
                byte[] buffer = new byte[65536];
                long left = length;
                while (left > 0)
                {
                    int want = (int)Math.Min(buffer.Length, left);
                    int read = input.Read(buffer, 0, want);
                    if (read <= 0) throw new Exception("This app file is damaged.");
                    output.Write(buffer, 0, read);
                    left -= read;
                }
            }
        }

        private static void ReadExactly(Stream stream, byte[] buffer, int offset, int count)
        {
            int done = 0;
            while (done < count)
            {
                int read = stream.Read(buffer, offset + done, count - done);
                if (read <= 0) throw new Exception("This app file is damaged.");
                done += read;
            }
        }

        private static void PrepareApp(string self, string defaultName)
        {
            long zipOffset;
            long zipLength;
            ReadFooter(self, out zipOffset, out zipLength);

            string hash = HashPayload(self, zipOffset, zipLength);
            string appsRoot = AppsRoot();
            Directory.CreateDirectory(appsRoot);
            string appDir = Path.Combine(appsRoot, hash);
            string marker = Path.Combine(appDir, ".ready");

            _firstRun = !File.Exists(marker);
            if (_firstRun)
            {
                string tempZip = Path.Combine(appsRoot, hash + ".zip");
                CopySlice(self, zipOffset, zipLength, tempZip);
                try
                {
                    if (Directory.Exists(appDir)) Directory.Delete(appDir, true);
                    ZipFile.ExtractToDirectory(tempZip, appDir);
                    File.WriteAllText(marker, "ok");
                }
                finally
                {
                    TryDelete(tempZip);
                }
            }

            _rootDir = appDir;
            _hash = hash;
            _config = ReadConfig(Path.Combine(appDir, ".trytools-app.json"), defaultName);
            _entryFile = null;
            foreach (string file in Directory.GetFiles(appDir))
            {
                if (string.Equals(Path.GetFileName(file), "index.html", StringComparison.OrdinalIgnoreCase))
                {
                    _entryFile = file;
                    break;
                }
            }
            if (_entryFile == null) throw new Exception("This app is damaged: index.html is missing.");
        }

        private static AppConfig ReadConfig(string path, string defaultName)
        {
            AppConfig config = new AppConfig();
            config.AppName = string.IsNullOrEmpty(defaultName) ? "My App" : defaultName;
            try
            {
                if (!File.Exists(path)) return config;
                JavaScriptSerializer serializer = new JavaScriptSerializer();
                Dictionary<string, object> data = serializer.Deserialize<Dictionary<string, object>>(
                    File.ReadAllText(path, Encoding.UTF8));
                if (data == null) return config;
                object value;
                if (data.TryGetValue("appName", out value) && value is string)
                {
                    string name = ((string)value).Trim();
                    if (name.Length > 0) config.AppName = name;
                }
                config.Width = ReadInt(data, "width", config.Width, 320, 3840);
                config.Height = ReadInt(data, "height", config.Height, 240, 2160);
                config.Fullscreen = ReadBool(data, "fullscreen", config.Fullscreen);
                config.StartMenu = ReadBool(data, "startMenu", config.StartMenu);
                config.Desktop = ReadBool(data, "desktop", config.Desktop);
            }
            catch
            {
                /* A missing or broken config file means the default settings. */
            }
            return config;
        }

        private static int ReadInt(Dictionary<string, object> data, string key, int fallback, int min, int max)
        {
            object value;
            if (!data.TryGetValue(key, out value) || value == null) return fallback;
            int number;
            try
            {
                number = Convert.ToInt32(value, CultureInfo.InvariantCulture);
            }
            catch
            {
                return fallback;
            }
            if (number < min) number = min;
            if (number > max) number = max;
            return number;
        }

        private static bool ReadBool(Dictionary<string, object> data, string key, bool fallback)
        {
            object value;
            if (!data.TryGetValue(key, out value) || !(value is bool)) return fallback;
            return (bool)value;
        }

        private static void TryDelete(string path)
        {
            try
            {
                if (File.Exists(path)) File.Delete(path);
            }
            catch
            {
                /* A leftover temp file is harmless. */
            }
        }

        private static void DeleteTree(string dir)
        {
            for (int i = 0; i < 12; i++)
            {
                try
                {
                    if (!Directory.Exists(dir)) return;
                    Directory.Delete(dir, true);
                    return;
                }
                catch
                {
                    Thread.Sleep(150);
                }
            }
        }

        /* ------------------------------ shortcuts ------------------------------ */

        private static void CreateShortcuts(string self, AppConfig config)
        {
            try
            {
                string fileName = config.AppName + ".lnk";
                string overrideDir = Environment.GetEnvironmentVariable("HTML_TO_EXE_SHORTCUT_DIR");
                if (config.StartMenu)
                {
                    string dir = string.IsNullOrEmpty(overrideDir)
                        ? Environment.GetFolderPath(Environment.SpecialFolder.Programs)
                        : Path.Combine(overrideDir, "Start Menu");
                    string link = Path.Combine(dir, fileName);
                    if (!File.Exists(link)) CreateShortcut(self, config.AppName, link);
                }
                if (config.Desktop)
                {
                    string dir = string.IsNullOrEmpty(overrideDir)
                        ? Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory)
                        : Path.Combine(overrideDir, "Desktop");
                    string link = Path.Combine(dir, fileName);
                    if (!File.Exists(link)) CreateShortcut(self, config.AppName, link);
                }
            }
            catch
            {
                /* A shortcut that cannot be made must not stop the app. */
            }
        }

        private static void CreateShortcut(string target, string description, string linkPath)
        {
            string parent = Path.GetDirectoryName(linkPath);
            if (!string.IsNullOrEmpty(parent) && !Directory.Exists(parent)) Directory.CreateDirectory(parent);
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) return;
            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember(
                "CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { linkPath });
            Type shortcutType = shortcut.GetType();
            shortcutType.InvokeMember(
                "TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { target });
            shortcutType.InvokeMember(
                "WorkingDirectory", BindingFlags.SetProperty, null, shortcut,
                new object[] { Path.GetDirectoryName(target) });
            shortcutType.InvokeMember(
                "IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { target + ",0" });
            shortcutType.InvokeMember(
                "Description", BindingFlags.SetProperty, null, shortcut, new object[] { description });
            shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, new object[0]);
        }

        /* ------------------------------- browser ------------------------------- */

        private static bool BrowserUsingProfile(string profile)
        {
            try
            {
                string needle = "--user-data-dir=\"" + profile + "\"";
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(
                    "SELECT CommandLine FROM Win32_Process WHERE Name='msedge.exe' OR Name='chrome.exe'"))
                using (ManagementObjectCollection items = searcher.Get())
                {
                    foreach (ManagementObject item in items)
                    {
                        object raw = item["CommandLine"];
                        string command = raw == null ? "" : raw.ToString();
                        if (command.IndexOf(needle, StringComparison.OrdinalIgnoreCase) < 0) continue;
                        if (command.IndexOf("--type=", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                        return true;
                    }
                }
            }
            catch
            {
                /* If the process list cannot be read, rely on the started process. */
            }
            return false;
        }

        private static void WaitForBrowserToClose(string profile)
        {
            /* Edge can restart itself (for example to leave a compatibility layer),
               so the started process may exit while the app window is still open.
               Keep the local server alive as long as a browser uses the app profile. */
            if (!BrowserUsingProfile(profile))
            {
                Stopwatch grace = Stopwatch.StartNew();
                while (grace.ElapsedMilliseconds < 2500)
                {
                    Thread.Sleep(250);
                    if (BrowserUsingProfile(profile)) break;
                }
                if (!BrowserUsingProfile(profile)) return;
            }
            while (BrowserUsingProfile(profile))
            {
                Thread.Sleep(500);
            }
        }

        private static string FindBrowser()
        {
            string[] roots = new string[]
            {
                Environment.GetEnvironmentVariable("ProgramFiles(x86)"),
                Environment.GetEnvironmentVariable("ProgramFiles"),
                Environment.GetEnvironmentVariable("LocalAppData")
            };
            string[] relatives = new string[]
            {
                @"Microsoft\Edge\Application\msedge.exe",
                @"Google\Chrome\Application\chrome.exe"
            };

            foreach (string relative in relatives)
            {
                foreach (string root in roots)
                {
                    if (string.IsNullOrEmpty(root)) continue;
                    string candidate = Path.Combine(root, relative);
                    if (File.Exists(candidate)) return candidate;
                }
            }
            return null;
        }

        /* ------------------------------- server -------------------------------- */

        private static void StartServer()
        {
            /* The same app keeps the same port, so its page keeps the same origin
               and localStorage/IndexedDB survive between launches. */
            int preferred = PreferredPort(_hash);
            TcpListener listener = null;
            try
            {
                listener = new TcpListener(IPAddress.Loopback, preferred);
                listener.Start();
            }
            catch (SocketException)
            {
                try
                {
                    if (listener != null) listener.Stop();
                }
                catch
                {
                    /* Nothing was started. */
                }
                listener = new TcpListener(IPAddress.Loopback, 0);
                listener.Start();
            }
            _listener = listener;
            Thread thread = new Thread(AcceptLoop);
            thread.IsBackground = true;
            thread.Start();
        }

        private static int PreferredPort(string hash)
        {
            uint value = 0;
            if (!string.IsNullOrEmpty(hash) && hash.Length >= 8)
            {
                try
                {
                    value = Convert.ToUInt32(hash.Substring(0, 8), 16);
                }
                catch
                {
                    value = 0;
                }
            }
            return 40000 + (int)(value % 20000);
        }

        private static void StopServer()
        {
            _running = false;
            try
            {
                if (_listener != null) _listener.Stop();
            }
            catch
            {
                /* Already stopped. */
            }
        }

        private static void AcceptLoop()
        {
            while (_running)
            {
                try
                {
                    TcpClient client = _listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(delegate(object state) { HandleClient((TcpClient)state); }, client);
                }
                catch (SocketException)
                {
                    if (!_running) return;
                }
                catch (ObjectDisposedException)
                {
                    return;
                }
                catch (InvalidOperationException)
                {
                    return;
                }
            }
        }

        private static void HandleClient(TcpClient client)
        {
            try
            {
                client.ReceiveTimeout = 5000;
                client.SendTimeout = 15000;
                using (client)
                using (NetworkStream stream = client.GetStream())
                {
                    string requestLine = ReadLine(stream);
                    if (requestLine == null) return;

                    string rangeHeader = "";
                    string cookieHeader = "";
                    while (true)
                    {
                        string line = ReadLine(stream);
                        if (line == null || line.Length == 0) break;
                        if (line.StartsWith("Range:", StringComparison.OrdinalIgnoreCase))
                        {
                            rangeHeader = line.Substring(6).Trim();
                        }
                        else if (line.StartsWith("Cookie:", StringComparison.OrdinalIgnoreCase))
                        {
                            cookieHeader = line.Substring(7).Trim();
                        }
                    }

                    string[] parts = requestLine.Split(' ');
                    if (parts.Length < 2)
                    {
                        SendText(stream, "400 Bad Request", "Bad request", false, "");
                        return;
                    }

                    string method = parts[0].ToUpperInvariant();
                    string target = parts[1];
                    if (method != "GET" && method != "HEAD")
                    {
                        SendText(stream, "405 Method Not Allowed", "Method not allowed", false, "");
                        return;
                    }

                    int cut = target.IndexOfAny(new char[] { '?', '#' });
                    if (cut >= 0) target = target.Substring(0, cut);

                    string openPath = "/__open/" + _token;
                    if (target.StartsWith("/__open/", StringComparison.Ordinal))
                    {
                        if (method == "GET" && string.Equals(target, openPath, StringComparison.Ordinal))
                        {
                            SendRedirect(stream, "/", "tt_session=" + _token + "; Path=/; SameSite=Strict");
                        }
                        else
                        {
                            SendText(stream, "403 Forbidden", "Forbidden", method == "HEAD", "");
                        }
                        return;
                    }

                    if (!HasSessionCookie(cookieHeader))
                    {
                        SendText(stream, "403 Forbidden", "Forbidden", method == "HEAD", "");
                        return;
                    }

                    string decoded;
                    try
                    {
                        decoded = Uri.UnescapeDataString(target);
                    }
                    catch
                    {
                        decoded = target;
                    }
                    decoded = decoded.Replace('\\', '/');

                    string rootFull = Path.GetFullPath(_rootDir);
                    string relative = decoded.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                    string combined;
                    try
                    {
                        combined = Path.GetFullPath(Path.Combine(rootFull, relative));
                    }
                    catch
                    {
                        SendText(stream, "400 Bad Request", "Bad request", method == "HEAD", "");
                        return;
                    }

                    bool inside = string.Equals(combined, rootFull, StringComparison.OrdinalIgnoreCase) ||
                        combined.StartsWith(rootFull + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
                    if (!inside)
                    {
                        SendText(stream, "403 Forbidden", "Forbidden", method == "HEAD", "");
                        return;
                    }

                    if (Directory.Exists(combined)) combined = Path.Combine(combined, "index.html");

                    if (!File.Exists(combined))
                    {
                        /* Pages without an extension fall back to index.html, like a single page app. */
                        if (Path.GetExtension(combined).Length == 0)
                        {
                            combined = _entryFile;
                        }
                        else
                        {
                            SendText(stream, "404 Not Found", "Not found", method == "HEAD", "");
                            return;
                        }
                    }

                    ServeFile(stream, combined, method == "HEAD", rangeHeader);
                }
            }
            catch
            {
                /* One bad request must not stop the local server. */
            }
        }

        private static bool HasSessionCookie(string cookieHeader)
        {
            if (string.IsNullOrEmpty(cookieHeader) || string.IsNullOrEmpty(_token)) return false;
            string[] pairs = cookieHeader.Split(';');
            for (int i = 0; i < pairs.Length; i++)
            {
                string pair = pairs[i].Trim();
                if (pair.StartsWith("tt_session=", StringComparison.Ordinal))
                {
                    string value = pair.Substring("tt_session=".Length);
                    return string.Equals(value, _token, StringComparison.Ordinal);
                }
            }
            return false;
        }

        private static void SendRedirect(NetworkStream stream, string location, string cookie)
        {
            string header = "HTTP/1.1 302 Found\r\n" +
                "Location: " + location + "\r\n" +
                "Set-Cookie: " + cookie + "\r\n" +
                "Content-Length: 0\r\n" +
                "Cache-Control: no-store\r\n" +
                "Connection: close\r\n\r\n";
            byte[] headerBytes = Encoding.ASCII.GetBytes(header);
            stream.Write(headerBytes, 0, headerBytes.Length);
            stream.Flush();
        }

        private static string ReadLine(NetworkStream stream)
        {
            MemoryStream buffer = new MemoryStream();
            int value;
            while (true)
            {
                value = stream.ReadByte();
                if (value == -1) break;
                if (value == '\n') break;
                if (value != '\r') buffer.WriteByte((byte)value);
                if (buffer.Length > 8192) break;
            }
            if (value == -1 && buffer.Length == 0) return null;
            return Encoding.ASCII.GetString(buffer.ToArray());
        }

        private static string ContentTypeFor(string path)
        {
            string ext = Path.GetExtension(path).ToLowerInvariant();
            switch (ext)
            {
                case ".html":
                case ".htm": return "text/html; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".js":
                case ".mjs":
                case ".cjs": return "text/javascript; charset=utf-8";
                case ".json":
                case ".map":
                case ".webmanifest": return "application/json; charset=utf-8";
                case ".svg": return "image/svg+xml";
                case ".png": return "image/png";
                case ".jpg":
                case ".jpeg": return "image/jpeg";
                case ".gif": return "image/gif";
                case ".webp": return "image/webp";
                case ".avif": return "image/avif";
                case ".ico": return "image/x-icon";
                case ".bmp": return "image/bmp";
                case ".woff": return "font/woff";
                case ".woff2": return "font/woff2";
                case ".ttf": return "font/ttf";
                case ".otf": return "font/otf";
                case ".eot": return "application/vnd.ms-fontobject";
                case ".mp3": return "audio/mpeg";
                case ".wav": return "audio/wav";
                case ".ogg": return "audio/ogg";
                case ".mp4": return "video/mp4";
                case ".webm": return "video/webm";
                case ".txt": return "text/plain; charset=utf-8";
                case ".xml": return "application/xml; charset=utf-8";
                case ".wasm": return "application/wasm";
                case ".pdf": return "application/pdf";
                case ".zip": return "application/zip";
                default: return "application/octet-stream";
            }
        }

        private static void SendText(NetworkStream stream, string status, string body, bool headOnly, string extraHeaders)
        {
            byte[] bytes = Encoding.UTF8.GetBytes(body);
            string header = "HTTP/1.1 " + status + "\r\n" +
                "Content-Type: text/plain; charset=utf-8\r\n" +
                "Content-Length: " + bytes.Length.ToString(CultureInfo.InvariantCulture) + "\r\n" +
                extraHeaders +
                "Cache-Control: no-cache\r\n" +
                "Connection: close\r\n\r\n";
            byte[] headerBytes = Encoding.ASCII.GetBytes(header);
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (!headOnly) stream.Write(bytes, 0, bytes.Length);
            stream.Flush();
        }

        private static void ServeFile(NetworkStream stream, string path, bool headOnly, string rangeHeader)
        {
            FileInfo info = new FileInfo(path);
            long length = info.Length;
            long start = 0;
            long end = length - 1;
            string status = "200 OK";
            string extra = "";

            if (!string.IsNullOrEmpty(rangeHeader) && rangeHeader.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase) && length > 0)
            {
                string spec = rangeHeader.Substring(6).Split(',')[0].Trim();
                int dash = spec.IndexOf('-');
                if (dash >= 0)
                {
                    string left = spec.Substring(0, dash).Trim();
                    string right = spec.Substring(dash + 1).Trim();
                    long a = 0;
                    long b = 0;
                    bool ok = true;
                    if (left.Length == 0)
                    {
                        if (long.TryParse(right, NumberStyles.None, CultureInfo.InvariantCulture, out b))
                        {
                            a = Math.Max(0, length - b);
                            b = length - 1;
                        }
                        else
                        {
                            ok = false;
                        }
                    }
                    else
                    {
                        if (!long.TryParse(left, NumberStyles.None, CultureInfo.InvariantCulture, out a)) ok = false;
                        if (ok && right.Length == 0) b = length - 1;
                        else if (ok && !long.TryParse(right, NumberStyles.None, CultureInfo.InvariantCulture, out b)) ok = false;
                    }
                    if (ok && a >= 0 && a < length && b >= a)
                    {
                        if (b >= length) b = length - 1;
                        start = a;
                        end = b;
                        status = "206 Partial Content";
                        extra = "Content-Range: bytes " + start.ToString(CultureInfo.InvariantCulture) + "-" +
                            end.ToString(CultureInfo.InvariantCulture) + "/" + length.ToString(CultureInfo.InvariantCulture) + "\r\n";
                    }
                }
            }

            long sendLength = end >= start ? end - start + 1 : 0;
            string header = "HTTP/1.1 " + status + "\r\n" +
                "Content-Type: " + ContentTypeFor(path) + "\r\n" +
                "Content-Length: " + sendLength.ToString(CultureInfo.InvariantCulture) + "\r\n" +
                extra +
                "Cache-Control: no-cache\r\n" +
                "Connection: close\r\n\r\n";
            byte[] headerBytes = Encoding.ASCII.GetBytes(header);
            stream.Write(headerBytes, 0, headerBytes.Length);

            if (!headOnly && sendLength > 0)
            {
                using (FileStream file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    file.Seek(start, SeekOrigin.Begin);
                    byte[] buffer = new byte[65536];
                    long left = sendLength;
                    while (left > 0)
                    {
                        int want = (int)Math.Min(buffer.Length, left);
                        int read = file.Read(buffer, 0, want);
                        if (read <= 0) break;
                        stream.Write(buffer, 0, read);
                        left -= read;
                    }
                }
            }
            stream.Flush();
        }
    }
}
