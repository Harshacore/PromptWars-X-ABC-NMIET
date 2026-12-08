import type {
  QuickCheckQuestion,
  SignalKind,
  StudyGuidePayload,
  TextbookRecommendation,
} from "./types";

interface TextbookCatalogRule {
  pattern: RegExp;
  build: (topic: string) => TextbookRecommendation[];
}

const TEXTBOOK_CATALOG: TextbookCatalogRule[] = [
  {
    pattern: /(data structure|algorithm|array|loop|complexity|tree|graph|dp|recursion|sort|stack|queue)/,
    build: (topic) => [
      {
        title: "Introduction to Algorithms (CLRS)",
        authors: "Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein",
        chapterHint: `Growth of Functions & Core Data Structures sections covering ${topic}`,
        whyItHelps: "Builds step-by-step formal intuition and loop-invariant reasoning.",
      },
      {
        title: "Data Structures and Algorithms in Java / C++",
        authors: "Michael T. Goodrich, Roberto Tamassia, Michael H. Goldwasser",
        chapterHint: `Introductory & Complexity Analysis chapters on ${topic}`,
        whyItHelps: "Clean visual traces and worked beginner-friendly code walkthroughs.",
      },
    ],
  },
  {
    pattern: /(database|sql|dbms|normaliz|transaction|acid|index|b-tree|join)/,
    build: (topic) => [
      {
        title: "Database System Concepts",
        authors: "Abraham Silberschatz, Henry F. Korth, S. Sudarshan",
        chapterHint: `Relational Model, Normalization & Query Processing chapters for ${topic}`,
        whyItHelps: "Explains relational algebra and schema design with clear table examples.",
      },
      {
        title: "Designing Data-Intensive Applications",
        authors: "Martin Kleppmann",
        chapterHint: `Storage, Retrieval & Transactions chapters related to ${topic}`,
        whyItHelps: "Connects classroom theory to real-world backend tradeoffs.",
      },
    ],
  },
  {
    pattern: /(operating system|os|process|thread|deadlock|paging|virtual memory|scheduling|semaphore)/,
    build: (topic) => [
      {
        title: "Operating System Concepts",
        authors: "Abraham Silberschatz, Peter B. Galvin, Greg Gagne",
        chapterHint: `Process Synchronization & Memory Management units covering ${topic}`,
        whyItHelps: "Standard campus reference with state diagrams and scheduling traces.",
      },
      {
        title: "Operating Systems: Three Easy Pieces (OSTEP)",
        authors: "Remzi H. Arpaci-Dusseau, Andrea C. Arpaci-Dusseau",
        chapterHint: `Virtualization & Concurrency chapters on ${topic}`,
        whyItHelps: "Short, crystal-clear mental models and C simulation snippets.",
      },
    ],
  },
  {
    pattern: /(network|tcp|udp|http|osi|routing|ip|subnet|dns|socket)/,
    build: (topic) => [
      {
        title: "Computer Networking: A Top-Down Approach",
        authors: "James F. Kurose, Keith W. Ross",
        chapterHint: `Application, Transport & Network Layer sections for ${topic}`,
        whyItHelps: "Uses concrete packet-flow analogies before diving into protocol headers.",
      },
      {
        title: "Computer Networks",
        authors: "Andrew S. Tanenbaum, Nick Feamster, David J. Wetherall",
        chapterHint: `Core Protocol Design chapters on ${topic}`,
        whyItHelps: "Strong conceptual grounding in layered architecture and error handling.",
      },
    ],
  },
  {
    pattern: /(calculus|linear algebra|matrix|eigen|integral|derivative|probability|stat|discrete)/,
    build: (topic) => [
      {
        title: "Introduction to Linear Algebra",
        authors: "Gilbert Strang",
        chapterHint: `Core Vector Spaces & Transformations chapters matching ${topic}`,
        whyItHelps: "Emphasizes geometric intuition alongside algebraic computation.",
      },
      {
        title: "Calculus: Early Transcendentals",
        authors: "James Stewart",
        chapterHint: `Worked Examples & Concept Check sections on ${topic}`,
        whyItHelps: "Step-by-step guided problem solving with visual curve sketches.",
      },
    ],
  },
  {
    pattern: /(machine learning|neural|regression|classification|ai|gradient|backprop)/,
    build: (topic) => [
      {
        title: "Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow",
        authors: "Aurélien Géron",
        chapterHint: `Foundational Model Training & Evaluation chapters on ${topic}`,
        whyItHelps: "Bridges intuition, math, and runnable code cleanly.",
      },
      {
        title: "Pattern Recognition and Machine Learning",
        authors: "Christopher M. Bishop",
        chapterHint: `Linear Models & Optimization foundations covering ${topic}`,
        whyItHelps: "Rigorous probabilistic derivations for deeper exam readiness.",
      },
    ],
  },
];

/**
 * Matches subject and topic keywords to authentic standard university textbooks
 * without fabricating page numbers.
 */
export function matchSubjectTextbooks(subject: string, topic: string): TextbookRecommendation[] {
  const combined = `${subject} ${topic}`.toLowerCase();
  const matched = TEXTBOOK_CATALOG.find((rule) => rule.pattern.test(combined));
  if (matched) return matched.build(topic);

  return [
    {
      title: `Foundations of ${subject}`,
      authors: "Standard University Course Reference Textbook",
      chapterHint: `Core Conceptual Overview & Worked Examples section on ${topic}`,
      whyItHelps: "Reviews prerequisites and walks through solved foundational exercises.",
    },
    {
      title: "Schaum's Outline Series (Subject-Matched Problem Practice)",
      authors: "McGraw Hill Education",
      chapterHint: `Solved Problems chapter covering ${topic}`,
      whyItHelps: "Fast step-by-step drills to turn passive notes into active problem solving.",
    },
  ];
}

/**
 * Deterministic subject-aware fallback Study Guide used when GEMINI_API_KEY is unset
 * or Gemini times out.
 */
export function buildCuratedStudyGuide(params: {
  subject: string;
  topic: string;
  topicHint?: string;
  signalKind?: SignalKind;
}): StudyGuidePayload {
  const { subject, topic, topicHint, signalKind } = params;
  const t = topic.toLowerCase();

  let summary = `${topic} in ${subject} connects the underlying rule to a repeatable step-by-step pattern. Focus on tracking what changes at each step rather than memorizing formulas.`;
  let intuitionExample = topicHint
    ? `Quick anchor from your instructor: ${topicHint}. Trace one tiny 3-item input by hand first before scaling up.`
    : "Take the smallest possible input (size 2 or 3), trace every state transition on paper, and verify why the output changes at each step.";
  let keyTakeaways = [
    `Identify the inputs, state transitions, and termination rule in ${topic}.`,
    "Test edge cases (empty input, single item, or boundary values) first.",
    "Explain the core idea in one plain sentence before solving full problems.",
  ];

  if (t.includes("array")) {
    summary =
      "An Array stores elements in contiguous memory slots, which lets the CPU jump straight to any index i in O(1) constant time using base_address + i * element_size.";
    intuitionExample =
      "Think of numbered lockers in a hallway: knowing locker #42 lets you walk straight there in 1 step (O(1)), whereas inserting a new locker in the middle forces neighbors to shift (O(n)).";
    keyTakeaways = [
      "Random access by index is O(1) because memory addresses are contiguous.",
      "Inserting or deleting in the middle shifts trailing elements, taking O(n).",
      "Watch 0-based indexing bounds: valid indices run from 0 to length - 1.",
    ];
  } else if (t.includes("nested loop")) {
    summary =
      "In a Nested Loop, the inner loop runs completely from start to finish for every single step of the outer loop—multiplying the total work across levels.";
    intuitionExample =
      "Picture a clock: for 1 move of the hour hand (outer loop, n steps), the minute hand completes a full sweep (inner loop, n steps) -> n x n = n^2 ticks.";
    keyTakeaways = [
      "Outer loop controls rows/passes; inner loop controls work inside each pass.",
      "Total iterations = (outer iterations) x (inner iterations) when bounds are independent.",
      "Always trace i=0 and i=1 with concrete numbers to spot dependent bounds like j < i.",
    ];
  } else if (t.includes("time complexity") || t.includes("big o") || t.includes("asymptotic")) {
    summary =
      "Time Complexity (Big-O) measures how the number of basic operations grows as input size n grows huge, ignoring hardware speed and constant multipliers.";
    intuitionExample =
      "If n = 1,000 items: an O(n) single pass does ~1,000 steps, while an O(n^2) nested pair-check does ~1,000,000 steps—the growth curve dominates as n scales.";
    keyTakeaways = [
      "Drop constants and lower-order terms: 3n^2 + 5n + 10 simplifies to O(n^2).",
      "Independent sequential loops add (O(n) + O(n) = O(n)); nested loops multiply.",
      "Binary halving loops (n -> n/2 -> n/4) yield O(log n).",
    ];
  } else if (signalKind === "fast") {
    summary = `Pacing bridge for ${topic}: pause the fast derivation and anchor on the single core invariant linking step 1 to step 2 in ${subject}.`;
  } else if (signalKind === "example") {
    summary = `Worked-intuition bridge for ${topic}: build one tiny concrete example with explicit numbers before reading general ${subject} notation.`;
  }

  return {
    subject,
    topic,
    source: "curated",
    summary,
    intuitionExample,
    keyTakeaways,
    textbooks: matchSubjectTextbooks(subject, topic),
  };
}

/**
 * Deterministic fallback Quick Check MCQ for common CS/STEM topics.
 */
export function buildCuratedQuickCheck(params: {
  subject: string;
  topic: string;
}): Omit<QuickCheckQuestion, "topicIndex" | "launchedAt"> {
  const t = params.topic.toLowerCase();

  if (t.includes("array")) {
    return {
      topicTitle: params.topic,
      question: "Why is accessing arr[i] in a standard array O(1) time regardless of array size?",
      options: [
        "Elements are stored in contiguous memory, so the address is computed directly",
        "The array is always sorted automatically on insert",
        "The CPU caches every element inside registers",
      ],
      correctIndex: 0,
      explanation: "Contiguous memory allows direct offset calculation: base + i * size.",
      source: "curated",
    };
  }

  if (t.includes("nested loop")) {
    return {
      topicTitle: params.topic,
      question:
        "If an outer loop runs n times and an independent inner loop runs n times, how many total inner steps execute?",
      options: ["2n steps", "n^2 steps", "log(n) steps"],
      correctIndex: 1,
      explanation: "Each of the n outer iterations runs all n inner iterations: n × n = n².",
      source: "curated",
    };
  }

  if (t.includes("time complexity") || t.includes("big o") || t.includes("asymptotic")) {
    return {
      topicTitle: params.topic,
      question: "What is the simplified Big-O complexity of 4n² + 25n + 100?",
      options: ["O(n)", "O(n²)", "O(n³)"],
      correctIndex: 1,
      explanation: "Big-O drops constant coefficients and lower-order terms, keeping n².",
      source: "curated",
    };
  }

  return {
    topicTitle: params.topic,
    question: `Which habit best verifies your grasp of "${params.topic}" in ${params.subject} before moving on?`,
    options: [
      "Tracing a small concrete 2–3 step example by hand",
      "Memorizing the final formula without checking edge cases",
      "Skipping intermediate state transitions",
    ],
    correctIndex: 0,
    explanation: "Hand-tracing a tiny concrete example immediately exposes any gap in assumptions.",
    source: "curated",
  };
}
