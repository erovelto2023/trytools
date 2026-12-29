import LicensingAdminNav from "@/components/admin/licensing/LicensingAdminNav";

export default function LicensingAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <LicensingAdminNav />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
