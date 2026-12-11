/**
 * Content configuration for the pebble landing experience.
 * All user-facing strings and data are kept in this file for easy replacement.
 */

export const legalVersion = '1.0';

export interface NavLinkItem {
  id: string;
  label: string;
  active?: boolean;
}

export interface CarouselSlide {
  id: string;
  caption: string;
  type: 'bars' | 'gradient' | 'gauge' | 'snack';
  title?: string;
  subtitle?: string;
  value?: string | number;
}

export const siteContent = {
  brand: {
    name: 'pebble',
    tagline: 'Animated explanations for every line of code',
  },
  navigation: {
    links: [
      { id: 'explore', label: 'Explore', active: true },
      { id: 'features', label: 'Features', active: false },
      { id: 'about', label: 'About Us', active: false },
    ] as NavLinkItem[],
    cta: 'Start Learning',
  },
  hero: {
    headline: {
      line1: "Stuck?",
      line2: "Visualize your code.",
      line3: "Work smarter.",
    },
    subtitle: "From confusing algorithms to animated explanations. Learn the logic, explore your code, and make every problem click with pebble.",
    cta: "Start Learning",
  },
  carousel: {
    slides: [
      {
        id: 'eye-contact',
        caption: 'Eye contact',
        type: 'bars',
        title: 'Gaze analysis',
      },
      {
        id: 'mood-swings',
        caption: 'Mood swings',
        type: 'gradient',
        title: 'Emotion matrix',
      },
      {
        id: 'focus-level',
        caption: 'Focus level',
        type: 'gauge',
        title: 'Attention tracking',
      },
      {
        id: 'snack-time',
        caption: 'Snack time',
        type: 'snack',
        title: 'Battery recharge',
      },
    ] as CarouselSlide[],
    slideDurationMs: 4000,
  },
};

export interface ThemeColors {
  gradientStart: string;
  gradientMid: string;
  gradientEnd: string;
  gradientCss: string;
  rimColors: [string, string, string];
  ctaBg: string;
  ctaText: string;
  cursorRing: string;
  cursorFill: string;
  cardAccent: string;
}

export const defaultColors: ThemeColors = {
  gradientStart: '#B33CF0',
  gradientMid: '#6C5CFF',
  gradientEnd: '#3CC8FF',
  gradientCss: 'linear-gradient(135deg, #B33CF0 0%, #6C5CFF 50%, #3CC8FF 100%)',
  rimColors: ['#B33CF0', '#6C5CFF', '#3CC8FF'],
  ctaBg: '#111113',
  ctaText: '#FFFFFF',
  cursorRing: 'rgba(108, 92, 255, 0.75)',
  cursorFill: 'rgba(108, 92, 255, 0.12)',
  cardAccent: '#6C5CFF',
};

export const featuresContent = {
  sectionIndex: '01-04',
  headline: {
    line1: 'See your code',
    line2: 'come alive',
  },
  uiCards: {
    visualize: {
      title: 'Visualize',
      subtext1: 'Watch every step run.',
      subtext2: 'Pause, rewind, replay.',
    },
    leetcode: {
      title: 'LeetCode problem',
      subtext: 'Paste any problem, see it solved.',
      problems: [
        { id: 1, name: '1. Two Sum', tag: 'Easy' },
        { id: 3, name: '3. Longest Substring', tag: 'Medium' },
      ],
    },
    complexity: {
      label: 'Time complexity',
      value: 'O(n log n)',
      badge: '+12% faster',
    },
  },
  tiles: {
    video: { chip: 'Walkthrough' },
    twoPointers: { chip: 'Two pointers' },
    algorithms: { chip: 'Algorithms' },
    yourCode: { chip: 'Your code' },
    sortingBars: { chip: 'Step by step' },
  },
  fragments: ['O(n)', 'left -> right', '{ your code }'],
};

export interface FooterLinkItem {
  label: string;
  href: string;
  isAnchor?: boolean;
  icon?: string;
}

export interface FooterColumn {
  title: string;
  links: FooterLinkItem[];
}

export const footerContent = {
  brand: {
    name: 'pebble',
    tagline: 'Watch algorithms think,\none step at a time.',
    cta: 'Start Learning ↗',
  },
  newsletter: {
    label: 'Stay updated',
    placeholder: 'Enter your email for updates...',
    buttonText: 'Join',
    successMessage: "You're on the list!",
  },
  columns: [
    {
      title: 'Explore',
      links: [
        { label: 'Explore', href: '#world', isAnchor: true },
        { label: 'Features', href: '#features', isAnchor: true },
        { label: 'About Us', href: '#about', isAnchor: false },
      ],
    },
    {
      title: 'Connect',
      links: [
        { label: 'Email support', href: 'mailto:hello@pebble.dev', icon: 'mail' },
        { label: 'GitHub', href: 'https://github.com', icon: 'github' },
        { label: 'Report an issue', href: '#about', isAnchor: false },
      ],
    },
  ],
  // AFTER
  bottom: {
    copyright: '© 2026 pebble. All rights reserved.',
    legal: [
      { label: 'Privacy Policy', href: '#privacy', isAnchor: false },
      { label: 'Terms of Service', href: '#terms', isAnchor: false },
    ],
  },
  wordmark: 'pebble',
};

export const quoteSectionContent = {
  headlineBefore: 'Code stops being scary when you can',
  headlineAccent: 'see',
  headlineAfter: 'it move.',
  paragraph:
    'Every problem comes with a step-by-step animation, a plain-English explanation, and your own code running line by line, so you understand why it works, not just what the answer is.',
  attribution: '- pebble learners',
};
export interface HowItWorksCapability {
  icon: 'code' | 'message' | 'file' | 'clock';
  title: string;
  description: string;
}

export type HowItWorksStepVisual =
  | 'your-code'
  | 'two-pointers'
  | 'sorting-bars'
  | 'video-generate';

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  visual: HowItWorksStepVisual;
}

export const howItWorksContent: {
  titleBefore: string;
  titleAccent: string;
  steps: HowItWorksStep[];
  cta: string;
  ctaLoggedIn: string;
} = {
  titleBefore: 'How to',
  titleAccent: 'Visualize',

  steps: [
    {
      number: '01',
      title: 'Paste your problem',
      description:
        'Drop in any LeetCode problem or your own code. pebble reads it and picks the right approach.',
      visual: 'your-code',
    },
    {
      number: '02',
      title: 'Watch it run',
      description:
        'See every step animate: pointers move, bars swap, values update, one line at a time.',
      visual: 'two-pointers',
    },
    {
      number: '03',
      title: 'Step, rewind, learn',
      description:
        'Pause, rewind and replay at your own speed until every move clicks.',
      visual: 'sorting-bars',
    },
    {
      number: '04',
      title: 'Generate your video',
      description:
        'Turn your code walkthrough into an engaging video. Generate, save and share animated explanations of your solutions.',
      visual: 'video-generate',
    },
  ],
  cta: 'Start Visualizing',
  ctaLoggedIn: 'Open chatbot',
};

export const readyToLearnContent = {
  label: 'ASK ANYTHING',
  subtitle:
    'Ask anything about code, data structures, or algorithms. Get a clear plain-English answer and a visual video showing how it works.',
  questions: [
    'Explain linked list',
    'What is the time complexity of a queue?',
    'Why is binary search O(log\u00A0n)?',
    "Stack vs queue: what's the difference?",
    'Explain recursion with an example',
    'When should I use dynamic programming?',
    'How do two pointers work?',
  ],
};

export const authContent = {
  brand: {
    name: 'pebble',
  },
  tabs: {
    signup: 'Sign up',
    login: 'Log in',
  },
  titles: {
    signup: {
      title: 'Create your account',
      subtitle: 'Join pebble and watch your code come alive.',
    },
    login: {
      title: 'Welcome back',
      subtitle: 'Log in to pick up where you left off.',
    },
  },
  fields: {
    name: {
      label: 'Full name',
      placeholder: 'Full name',
    },
    email: {
      label: 'Email address',
      placeholder: 'Email address',
    },
    password: {
      label: 'Password',
      placeholder: 'Password',
      hint: 'At least 8 characters',
    },
    confirmPassword: {
      label: 'Confirm password',
      placeholder: 'Confirm password',
    },
  },
  submit: {
    signup: 'Sign up',
    login: 'Log in',
  },
  divider: {
    signup: 'Or sign up with',
    login: 'Or log in with',
  },
  google: {
    buttonText: 'Continue with Google',
  },
  footer: {
    signup: {
      termsNotice: 'By signing up, you agree to the Terms of Service and Privacy Policy.',
      termsLinkText: 'Terms of Service',
      privacyLinkText: 'Privacy Policy',
      switchPrompt: 'Already have an account?',
      switchAction: 'Log in',
    },
    login: {
      switchPrompt: "Don't have an account?",
      switchAction: 'Sign up',
    },
  },
  errors: {
    nameRequired: 'Full name must be at least 2 characters.',
    emailInvalid: 'Please enter a valid email address.',
    passwordLength: 'Password must be at least 8 characters.',
    passwordMismatch: "Passwords don't match",
    loginPasswordRequired: 'Password is required.',
    genericFailure: 'Something went wrong. Please try again.',
  },
  success: {
    signupTitle: "You're in, {name}!",
    loginTitle: 'Welcome back!',
    subtitle: 'Taking you to pebble...',
    continueButton: 'Continue',
  },
  forgotPassword: 'Forgot password?',
  showcase: {
    slides: [
      {
        quote: "Watch every step of your algorithm run, one move at a time.",
        label: "Visualize",
      },
      {
        quote: "Paste a LeetCode problem and see the two pointers move.",
        label: "Practice",
      },
      {
        quote: "Understand your own code, not just the answer.",
        label: "Learn",
      },
    ],
    durationMs: 5000,
  },
};


export interface TeamMember {
  id: string;
  variant: 0 | 1 | 2 | 3;
  name: string;
  role: string;
  bio: string;
  skills: string[];
  photo?: string;
  socials: {
    linkedin: string;
    github: string;
    email: string;
  };
}

export interface LegalSectionItem {
  id: string;
  title: string;
  tldr?: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocumentContent {
  title: string;
  intro: string;
  sections: LegalSectionItem[];
}

export const legalContent: {
  version: string;
  lastUpdated: string;
  terms: LegalDocumentContent;
  privacy: LegalDocumentContent;
} = {
  version: legalVersion,
  lastUpdated: 'December 2026',
  terms: {
    title: "Terms of Service",
    intro: "These are the ground rules for using pebble, an educational platform run by Team pebble. Using pebble means you agree to them.",
    sections: [
      {
        id: "accepting-these-terms",
        title: "Accepting these terms",
        tldr: "Using pebble or creating an account means you agree to these rules.",
        paragraphs: [
          "By using pebble or creating an account, you agree to these Terms and our Privacy Policy. You must be at least 16, or have a parent or guardian's permission. If you don't agree, please don't use pebble.",
        ],
      },
      {
        id: "your-account",
        title: "Your account",
        tldr: "Keep your details accurate and your password private. You are responsible for what happens in your account.",
        paragraphs: [
          "You can sign up with an email and password or with Google. Give us accurate information, keep your login private, and tell us at Support@pebble.dev if you think someone else has accessed your account.",
        ],
      },
      {
        id: "acceptable-use",
        title: "Acceptable use",
        tldr: "Use pebble to learn. Don't use it to harm people, break the law or overload the service.",
        paragraphs: [
          "Please don't:",
        ],
        bullets: [
          "Upload or run malware, exploits, or code meant to break the playground or attack others.",
          "Scrape pebble, or generate videos or AI answers in bulk with automated tools.",
          "Harass others, or try to bypass usage limits or security.",
        ],
      },
      {
        id: "your-content",
        title: "Your content",
        tldr: "Your code, prompts and chats stay yours. You let us process them only to run pebble for you.",
        paragraphs: [
          "You own the code, prompts and other content you submit. You give us a limited licence to store, process and display it so we can provide the service to you. Make sure you have the right to submit what you share, and don't include passwords, API keys or other sensitive information.",
        ],
      },
      {
        id: "ai-answers-and-videos",
        title: "AI answers & videos",
        tldr: "AI can be wrong. Treat answers and videos as learning aids and double-check important things.",
        paragraphs: [
          "pebble uses AI to answer questions and generate explanation videos. Outputs may be inaccurate, incomplete or similar to what other users receive. They are for education only and are not professional advice.",
        ],
      },
      {
        id: "code-playground",
        title: "Code playground",
        tldr: "Your code runs with limits and no guarantees.",
        paragraphs: [
          "The playground runs the code you submit to produce step-by-step visualizations. It has time and resource limits and is provided as is, so don't rely on it for anything critical.",
        ],
      },
      {
        id: "ownership-and-ending-access",
        title: "Ownership & ending access",
        tldr: "pebble's design and code belong to us. We can change the service or suspend accounts that break these rules, and you can leave any time.",
        paragraphs: [
          "The pebble name, design, visuals and software belong to Team pebble. You may use the service for personal, non-commercial learning. We may change, pause or end features, and may suspend accounts that break these Terms. You can stop using pebble or ask us to delete your account at any time.",
        ],
      },
      {
        id: "liability-law-and-contact",
        title: "Liability, law & contact",
        tldr: "pebble is provided as is. These Terms follow the law of India.",
        paragraphs: [
          "pebble is provided \"as is\" without guarantees. To the extent the law allows, Team pebble is not liable for indirect or consequential losses from using the service. These Terms are governed by the laws of India. We may update them, and the date at the top will change when we do. Questions? Email Support@pebble.dev.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "This page explains what personal data pebble collects, why, and the choices you have. Team pebble runs pebble and is responsible for your data.",
    sections: [
      {
        id: "what-we-collect",
        title: "What we collect",
        tldr: "Your account details, what you create on pebble, and basic technical data.",
        paragraphs: [
          "We collect only what we need to run pebble:",
        ],
        bullets: [
          "Account: your name, email, and password (stored as a secure hash, never as plain text). If you use Google sign-in, we receive your basic Google profile.",
          "Your content: code, prompts, chat history, playground runs, generated videos and settings.",
          "Technical: browser and device type, IP address, and basic usage and error logs.",
        ],
      },
      {
        id: "how-we-use-it",
        title: "How we use it",
        tldr: "To run pebble, keep it secure and make it better. We don't sell your data.",
        paragraphs: [
          "We use your data to sign you in, answer your questions, run your code, generate and save your videos, fix bugs, prevent abuse, and send essential service messages. We do not sell your personal data.",
        ],
      },
      {
        id: "ai-and-video-providers",
        title: "AI & video providers",
        tldr: "Your prompts and code are sent to outside AI services to create results.",
        paragraphs: [
          "To produce answers and videos, the prompts and code you submit are processed by third-party AI and video-generation providers. Please don't include sensitive personal information in what you submit.",
        ],
      },
      {
        id: "browser-storage",
        title: "Browser storage",
        tldr: "We keep your login in your browser. We don't use advertising trackers.",
        paragraphs: [
          "pebble stores your login token, basic profile and a few preferences in your browser's local storage so you stay signed in. Clearing your browser data or logging out removes them. We don't use advertising trackers.",
        ],
      },
      {
        id: "sharing-security-and-retention",
        title: "Sharing, security & retention",
        tldr: "We share data only with the services that help us run pebble, protect it, and keep it while your account is active.",
        paragraphs: [
          "We share data only with service providers that help us operate pebble (such as hosting, AI and sign-in providers) or when the law requires it. We use reasonable safeguards, but no online service is perfectly secure. We keep your data while your account is active and delete it within a reasonable time after you ask.",
        ],
      },
      {
        id: "your-rights",
        title: "Your rights",
        tldr: "You can see, correct, export or delete your data by emailing us.",
        paragraphs: [
          "You can ask to access, correct, export or delete your personal data, or to close your account, by emailing Support@pebble.dev. Depending on where you live, laws such as India's DPDP Act or the GDPR may give you additional rights, and we will honour them.",
        ],
      },
      {
        id: "children-changes-and-contact",
        title: "Children, changes & contact",
        tldr: "pebble is not for young children. We'll update the date here if this policy changes.",
        paragraphs: [
          "pebble is not intended for children under 16. If we change this policy, we'll update the date and version at the top. Privacy questions? Email Support@pebble.dev.",
        ],
      },
    ],
  },
};

export const aboutContent = {
  hero: {
    label: 'About us',
    headlineBefore: 'The team behind',
    headlineAccent: 'pebble',
    mission:
      'We built pebble so every learner can watch an algorithm think, one step at a time.',
    scrollCue: 'Scroll to meet us',
  },
  story: {
    label: 'What we believe',
    heading: 'Learning code should feel visual, patient, and yours.',
    values: [
      {
        id: 'visual-first',
        icon: 'eye' as const,
        title: 'Visual first',
        description:
          'Every loop, pointer, and swap clicks faster when you can watch state transform right in front of you.',
      },
      {
        id: 'learn-by-doing',
        icon: 'code' as const,
        title: 'Learn by doing',
        description:
          'Bring your own code or any LeetCode problem, pause on tricky lines, and see what happens next.',
      },
      {
        id: 'built-for-beginners',
        icon: 'compass' as const,
        title: 'Built for beginners',
        description:
          'No jargon walls or skipped steps. Plain-English guidance walks beside every animated frame.',
      },
    ],
  },
  teamSection: {
    label: 'Meet the team',
    heading: 'Built by four friends who love clarity',
    subtitle:
      'Four makers turning intimidating data structures into calm, step-by-step visual stories.',
  },
  team: [
    {
      id: 'member-1',
      variant: 0,
      name: 'Ridhi Singla',
      role: 'AI & Full-Stack',
      bio: 'Passionate about building intelligent applications and creative tech solutions. Loves exploring AI, solving problems, and turning ideas into working products.',
      photo: '',
      socials: { linkedin: 'https://www.linkedin.com/in/ridhi-singla-9640b6307', github: 'https://github.com/rsinglacodes/', email: 'mailto:singlaridhi2007@gmail.com' },
    },
    {
      id: 'member-2',
      variant: 1,
      name: 'Amvi',
      role: 'Full-Stack Developer',
      bio: 'Enjoys developing modern web applications and creating smooth user experiences. Passionate about learning new technologies and building practical solutions.',
      photo: '',
      socials: { linkedin: 'https://www.linkedin.com/in/amvi-302b9631a/', github: 'https://GitHub.com/Amvi3007', email: 'mailto:amvi3007@gmail.com' },
    },
    {
      id: 'member-3',
      variant: 2,
      name: 'Harmanpreet Kaur',
      role: 'Full-Stack Developer',
      bio: 'Interested in software development and innovative problem-solving. Enjoys exploring new tools, writing clean code, and bringing creative ideas to life.',
      photo: '',
      socials: { linkedin: 'https://www.linkedin.com/in/harmanpreetkaur-aiml/', github: 'https://github.com/Harmanpreet15', email: 'mailto:Harmandhaliwall147@gmail.com' },
    },
    {
      id: 'member-4',
      variant: 3,
      name: 'Alisha Vashishth',
      role: 'Full-Stack Developer',
      bio: 'Enthusiastic about technology and building meaningful digital experiences. Loves experimenting with new ideas and developing solutions that make an impact.',
      photo: '',
      socials: { linkedin: 'https://www.linkedin.com/in/alishavashishth/', github: 'https://github.com/AlishaVashishth/', email: 'mailto:alisha230207@gmail.com' },
    },
  ] as TeamMember[],
  contact: {
    label: 'Contact',
    heading: "We're here to help",
    subtitle:
      'Have feedback, found a bug, or want to say hello? Send us a message anytime.',
    email: 'support@pebble.dev',
    emailCardTitle: 'Email support',
    copyLabel: 'Copy',
    copiedLabel: 'Copied!',
    bugCardTitle: 'Report a bug',
    bugCardLinkLabel: 'Open bug report form',
    bugCardHref: '#contact-form',
    responseCardTitle: 'Response & reporting tips',
    responseTime: 'Typical response time: within 24–48 hours',
    bugTips:
      'When reporting an issue, please include steps to reproduce, your browser, and a screenshot if possible.',
    form: {
      nameLabel: 'Name',
      namePlaceholder: 'Your name',
      emailLabel: 'Email',
      emailPlaceholder: 'you@example.com',
      topicLabel: 'Topic',
      topics: ['Bug', 'Account or login issue', 'Feedback', 'Something else'],
      messageLabel: 'Message',
      messagePlaceholder: 'Share what happened or what you have in mind...',
      maxLength: 1000,
      submitLabel: 'Send message',
      submittingLabel: 'Sending...',
      successTitle: 'Thanks! Your message is on its way.',
      successSubtitle:
        "We've prepared your message. Feel free to send another note if needed.",
      sendAnotherLabel: 'Send another',
      errorGeneric: 'Something went wrong sending your message. Please try again.',
      errors: {
        nameMin: 'Name must be at least 2 characters.',
        emailInvalid: 'Please enter a valid email address.',
        messageMin: 'Message must be at least 10 characters.',
      },
    },
  },
  finalCta: {
    heading: 'Ready to see your code come alive?',
    cta: 'Start Learning',
    ctaLoggedIn: 'Open chatbot',
  },
};