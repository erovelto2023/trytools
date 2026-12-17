/**
 * Checks for post polls, ratings, surveys, quizzes and video links.
 * Runs straight from the TypeScript source with `npm run test:engagement`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  gradeQuiz,
  sanitizeEngagements,
  stripQuizAnswers,
  summarizeResponses,
  validateAnswers,
} from "../src/lib/engagement.ts";
import { parseVideoUrl } from "../src/lib/video.ts";

test("engagement items are cleaned and bad items are dropped", () => {
  const list = sanitizeEngagements([
    { id: "bad1", kind: "nope", title: "X", questions: [] },
    {
      id: "poll_1",
      kind: "poll",
      title: "Favourite format",
      questions: [
        { id: "q1", prompt: "Pick one", type: "multiple", options: ["PNG", "JPG", "WEBP"] },
        { id: "q2", prompt: "Ignored second question", options: ["A", "B"] },
      ],
    },
    {
      id: "poll_2",
      kind: "poll",
      title: "Too few choices",
      questions: [{ id: "q1", prompt: "Pick", options: ["Only one"] }],
    },
    {
      id: "quiz_1",
      kind: "quiz",
      title: "Quiz",
      questions: [
        { id: "q1", prompt: "2 + 2", options: ["3", "4"], correct: 9 },
        { id: "q2", prompt: "Round?", options: ["Yes", "No"], correct: 1 },
      ],
    },
    {
      id: "rate_1",
      kind: "rating",
      title: "",
      questions: [{ prompt: "", type: "text", minLabel: "", maxLabel: "" }],
    },
  ]);

  assert.equal(list.length, 3);
  assert.equal(list[0].id, "poll_1");
  assert.equal(list[0].questions.length, 1);
  assert.equal(list[0].questions[0].type, "single");
  assert.equal(list[1].id, "quiz_1");
  assert.equal(list[1].questions[0].correct, 0);
  assert.equal(list[1].questions[1].correct, 1);
  assert.equal(list[2].kind, "rating");
  assert.equal(list[2].title, "How useful was this post?");
  assert.equal(list[2].questions[0].type, "scale");
  assert.equal(list[2].questions[0].minLabel, "Not useful");
});

test("quiz answers are hidden from the public shape", () => {
  const [quiz] = sanitizeEngagements([
    {
      id: "quiz_pub",
      kind: "quiz",
      title: "Quiz",
      questions: [{ id: "q1", prompt: "2 + 2", options: ["3", "4"], correct: 1 }],
    },
  ]);
  assert.equal(quiz.questions[0].correct, 1);
  const [pub] = stripQuizAnswers([quiz]);
  assert.equal("correct" in pub.questions[0], false);
  assert.deepEqual(pub.questions[0].options, ["3", "4"]);
});

const SURVEY = sanitizeEngagements([
  {
    id: "survey_1",
    kind: "survey",
    title: "Feedback",
    questions: [
      { id: "q1", prompt: "Pick one", type: "single", options: ["A", "B"] },
      { id: "q2", prompt: "Pick many", type: "multiple", options: ["A", "B", "C"] },
      { id: "q3", prompt: "Rate it", type: "scale", options: [] },
      { id: "q4", prompt: "Say more", type: "text", options: [] },
    ],
  },
])[0];

test("answers must match each question type", () => {
  assert.equal(validateAnswers(SURVEY, []).ok, false);
  assert.equal(
    validateAnswers(SURVEY, [
      { questionId: "q1", value: 2 },
      { questionId: "q2", value: [0] },
      { questionId: "q3", value: 5 },
      { questionId: "q4", value: "Hi" },
    ]).ok,
    false
  );
  assert.equal(
    validateAnswers(SURVEY, [
      { questionId: "q1", value: 1 },
      { questionId: "q2", value: [2, 0] },
      { questionId: "q3", value: 4 },
      { questionId: "q4", value: "  More of this  " },
    ]).ok,
    true
  );

  const good = validateAnswers(SURVEY, [
    { questionId: "q4", value: "  More of this  " },
    { questionId: "q1", value: 1 },
    { questionId: "q2", value: [2, 0] },
    { questionId: "q3", value: 4 },
  ]);
  assert.equal(good.ok, true);
  assert.deepEqual(good.answers, [
    { questionId: "q1", value: 1 },
    { questionId: "q2", value: [0, 2] },
    { questionId: "q3", value: 4 },
    { questionId: "q4", value: "More of this" },
  ]);
});

const POLL = sanitizeEngagements([
  {
    id: "poll_1",
    kind: "poll",
    title: "Favourite format",
    questions: [{ id: "q1", prompt: "Pick one", options: ["PNG", "JPG", "WEBP"] }],
  },
])[0];

test("poll results add up votes and percentages use answered count", () => {
  const results = summarizeResponses(POLL, [
    { answers: [{ questionId: "q1", value: 0 }] },
    { answers: [{ questionId: "q1", value: 2 }] },
    { answers: [{ questionId: "q1", value: 2 }] },
  ]);
  assert.equal(results.total, 3);
  assert.deepEqual(results.questions[0].counts, [1, 0, 2]);
  assert.equal(results.questions[0].answered, 3);
});

test("rating and survey results give averages and counts", () => {
  const results = summarizeResponses(SURVEY, [
    {
      answers: [
        { questionId: "q1", value: 1 },
        { questionId: "q2", value: [0, 1] },
        { questionId: "q3", value: 4 },
        { questionId: "q4", value: "Good" },
      ],
    },
    {
      answers: [
        { questionId: "q1", value: 0 },
        { questionId: "q2", value: [1] },
        { questionId: "q3", value: 5 },
        { questionId: "q4", value: "Nice" },
      ],
    },
  ]);
  assert.equal(results.total, 2);
  assert.deepEqual(results.questions[0].counts, [1, 1]);
  assert.deepEqual(results.questions[1].counts, [1, 2, 0]);
  assert.equal(results.questions[2].average, 4.5);
  assert.equal(results.questions[3].textCount, 2);
});

const QUIZ = sanitizeEngagements([
  {
    id: "quiz_1",
    kind: "quiz",
    title: "Quiz",
    questions: [
      { id: "q1", prompt: "2 + 2", options: ["3", "4"], correct: 1 },
      { id: "q2", prompt: "Sky colour", options: ["Blue", "Green"], correct: 0 },
    ],
  },
])[0];

test("quizzes are graded on the server and average scores are kept", () => {
  const first = gradeQuiz(QUIZ, [
    { questionId: "q1", value: 1 },
    { questionId: "q2", value: 1 },
  ]);
  assert.deepEqual(first, { score: 1, total: 2, correct: { q1: 1, q2: 0 } });
  assert.equal(gradeQuiz(POLL, []), null);

  const results = summarizeResponses(QUIZ, [
    {
      answers: [
        { questionId: "q1", value: 1 },
        { questionId: "q2", value: 0 },
      ],
    },
    {
      answers: [
        { questionId: "q1", value: 1 },
        { questionId: "q2", value: 1 },
      ],
    },
  ]);
  assert.equal(results.total, 2);
  assert.equal(results.averageScore, 1.5);
});

test("video links turn into safe embed addresses", () => {
  assert.deepEqual(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), {
    kind: "youtube",
    src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  });
  assert.deepEqual(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ?t=10"), {
    kind: "youtube",
    src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  });
  assert.deepEqual(parseVideoUrl("https://www.youtube.com/shorts/abcDEF12345"), {
    kind: "youtube",
    src: "https://www.youtube-nocookie.com/embed/abcDEF12345",
  });
  assert.deepEqual(parseVideoUrl("https://vimeo.com/123456789"), {
    kind: "vimeo",
    src: "https://player.vimeo.com/video/123456789",
  });
  assert.deepEqual(parseVideoUrl("https://player.vimeo.com/video/123456789"), {
    kind: "vimeo",
    src: "https://player.vimeo.com/video/123456789",
  });
  assert.deepEqual(parseVideoUrl("https://cdn.example.com/demo.mp4?x=1"), {
    kind: "file",
    src: "https://cdn.example.com/demo.mp4?x=1",
  });
  assert.equal(parseVideoUrl(""), null);
  assert.equal(parseVideoUrl("not a link"), null);
  assert.equal(parseVideoUrl("javascript:alert(1)"), null);
  assert.equal(parseVideoUrl("https://example.com/about"), null);
  assert.equal(parseVideoUrl("https://vimeo.com/channels/staff"), null);
});
