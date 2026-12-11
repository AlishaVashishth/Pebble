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
    title: 'Terms of Service',
    intro:
      'These Terms of Service govern your access to and use of pebble, an educational platform operated by [Team/Project Name]. By creating an account or using pebble, you agree to follow these terms, which explain your rights, responsibilities, and how our tools work.',
    sections: [
      {
        id: 'acceptance',
        title: 'Acceptance',
        tldr: 'Using pebble or creating an account means you agree to these Terms of Service and our Privacy Policy.',
        paragraphs: [
          'By accessing pebble, creating an account, or using any part of the platform, you agree to be bound by these Terms of Service and our Privacy Policy. These terms form a binding agreement between you and [Team/Project Name].',
          'If you do not agree with any part of these terms, you must stop using pebble and, if applicable, delete or discontinue use of your account.',
        ],
      },
      {
        id: 'about-pebble',
        title: 'About pebble',
        tldr: 'pebble is an educational workspace for learning algorithms through AI explanations, a code playground, and animated walkthrough videos.',
        paragraphs: [
          'pebble is an educational platform designed to help learners understand programming concepts, data structures, and algorithms. Within pebble, registered users can paste code snippets or problem statements, chat with an AI learning assistant, execute code in an interactive playground, and generate animated explanation videos.',
          'Your saved conversations, code runs, and generated videos are associated with and stored under your individual account so you can revisit your learning progress across sessions.',
        ],
        bullets: [
          'Interactive AI chat for plain-English explanations of code and algorithmic logic.',
          'An educational code playground for testing and exploring solutions.',
          'Animated video generation to visualize how algorithms work step by step.',
        ],
      },
      {
        id: 'eligibility-and-minimum-age',
        title: 'Eligibility & minimum age',
        tldr: 'You must be at least [Minimum Age] years old and legally able to agree to these terms.',
        paragraphs: [
          'You must be at least [Minimum Age] years old to create an account or use pebble. By using the service, you confirm that you meet this minimum age requirement and have the legal capacity to enter into this agreement.',
          'If you are under the age of majority in your region and are permitted to use online services only with parental or guardian consent, you confirm that a parent or legal guardian has reviewed and agreed to these terms on your behalf. If you are using pebble on behalf of a school, class, or organization, you confirm that you have authority to accept these terms for that group.',
        ],
      },
      {
        id: 'accounts-and-security',
        title: 'Accounts & security',
        tldr: 'Keep your login details secure, provide accurate info, and let us know right away if your account is compromised.',
        paragraphs: [
          'To access core pebble features such as the AI assistant, playground history, and video generation, you must create an account using either an email address and password or Google sign-in. You agree to provide accurate, current information when registering and to keep your account details up to date.',
          'You are responsible for safeguarding your password and for all activity that occurs under your account. Do not share your credentials with others or allow unauthorized persons to access your account.',
        ],
        bullets: [
          'Choose a strong, unique password if registering with email and password.',
          'Notify [Team/Project Name] immediately at [Support Email] if you suspect unauthorized access or a security breach.',
          'We may suspend or lock an account if we detect suspicious activity or a violation of these terms.',
        ],
      },
      {
        id: 'acceptable-use',
        title: 'Acceptable use',
        tldr: 'Use pebble respectfully for learning; never upload malware, abuse the sandbox, scrape the site, spam video generation, or harass others.',
        paragraphs: [
          'You agree to use pebble solely for lawful, personal, or educational purposes. You must not misuse the platform, interfere with other learners, or attempt to bypass technical safeguards.',
        ],
        bullets: [
          'No malware or harmful code: You must not upload, paste, or execute viruses, ransomware, worms, cryptominers, exploits, or any code intended to harm systems or steal data.',
          'No sandbox or playground abuse: You must not attempt to escape, overload, or exploit the code execution environment, probe internal networks, consume excessive compute resources, or launch denial-of-service attacks.',
          'No scraping or unauthorized automation: You must not use bots, crawlers, or automated scripts to scrape content, extract data, or reverse-engineer pebble.',
          'No mass automated video generation: You must not automate or bulk-trigger AI chats or animated video generation in ways that bypass rate limits or degrade service for other users.',
          'No harassment or illegal content: You must not submit content or prompts that are abusive, harassing, defamatory, discriminatory, infringing, or unlawful.',
        ],
      },
      {
        id: 'your-content',
        title: 'Your content',
        tldr: 'You keep ownership of the code, problems, and prompts you submit; you grant us only the licence needed to run pebble.',
        paragraphs: [
          'You retain full ownership and any intellectual property rights you hold in the code snippets, problem descriptions, chat prompts, and other materials you submit to pebble ("Your Content").',
          'To operate the platform, you grant [Team/Project Name] a limited, non-exclusive, worldwide, royalty-free licence to host, store, process, execute, transmit, and display Your Content solely as needed to provide, maintain, secure, and improve pebble features for your account, including generating AI responses and animated videos at your request.',
          'You represent and warrant that you have the necessary rights to submit Your Content and that doing so does not violate third-party intellectual property, privacy, or contractual rights.',
        ],
      },
      {
        id: 'ai-generated-content-and-videos',
        title: 'AI-generated content & videos',
        tldr: 'AI explanations and generated videos are for educational support only and may contain mistakes, so always verify important code.',
        paragraphs: [
          'pebble uses artificial intelligence and automated rendering systems to explain concepts, answer coding questions, and produce animated walkthrough videos. While we aim for clarity and accuracy, AI outputs and animations may contain errors, outdated information, logical bugs, or incomplete edge cases.',
          'All AI-generated explanations, suggested code, complexity estimates, and videos are provided strictly for educational and informational purposes. They do not constitute professional engineering, security, legal, or academic advice, and you are responsible for reviewing, testing, and verifying any code or explanation before relying on it in production, exams, or graded work.',
        ],
        bullets: [
          'Do not treat AI explanations as guaranteed to be error-free or optimal.',
          'Follow your school, university, or employer policies regarding the use of AI assistance.',
        ],
      },
      {
        id: 'code-execution-and-playground',
        title: 'Code execution & playground',
        tldr: 'Code runs in an isolated sandbox with strict time and memory limits, and we are not responsible for unsaved code or execution interruptions.',
        paragraphs: [
          'When you run code in the pebble playground, your code executes inside an isolated environment with strict limits on execution time, memory, storage, and network access. Commands or programs that exceed these limits may be paused, throttled, or terminated automatically.',
          'Although we isolate playground runs for safety, you should never enter sensitive secrets, API keys, passwords, or confidential proprietary source code into the playground or chat. We do not guarantee uninterrupted execution or permanent retention of temporary playground runs, so keep local backups of any code you care about.',
        ],
      },
      {
        id: 'third-party-services',
        title: 'Third-party services',
        tldr: 'pebble relies on third-party providers for Google sign-in, AI/video generation, and cloud hosting, each governed by its own terms.',
        paragraphs: [
          'To deliver pebble, we integrate with trusted third-party services, including Google for authentication (Google sign-in), external AI and video-rendering providers to process prompts and generate animations, and cloud hosting and database providers to store your account data and serve the application.',
          'When you choose to sign in with Google or trigger AI and video features, relevant data is transmitted to those providers as described in our Privacy Policy. [Team/Project Name] does not control and is not responsible for the independent policies, uptime, or practices of third-party providers.',
        ],
      },
      {
        id: 'intellectual-property',
        title: 'Intellectual property',
        tldr: 'pebble, its branding, UI, and software belong to [Team/Project Name] and may not be copied or redistributed without permission.',
        paragraphs: [
          'Excluding Your Content and open-source components governed by their respective licences, all rights, title, and interest in and to pebble, including its name, logo, 3D visuals, user interface, animations, graphics, text, and underlying software, belong to [Team/Project Name] and its licensors.',
          'We grant you a personal, limited, non-exclusive, non-transferable, revocable licence to access and use pebble for your own educational use in accordance with these terms. You may not copy, modify, distribute, sell, lease, or create derivative works from pebble branding or platform software without our prior written consent.',
        ],
      },
      {
        id: 'availability-changes-and-termination',
        title: 'Availability, changes & termination',
        tldr: 'We may update, pause, or discontinue features, and either you or we may end your account access if needed.',
        paragraphs: [
          'We continuously work to improve pebble and may add, modify, suspend, or remove features, limits, or supported languages at any time without prior liability. Temporary downtime may occur for maintenance, updates, or external provider outages.',
          'You may stop using pebble or request deletion of your account at any time by contacting [Support Email]. We reserve the right to suspend or terminate your access immediately, with or without notice, if you breach these terms, pose a security risk, or misuse the service. Sections that by nature should survive termination, including ownership, disclaimers, liability limits, and governing law, will remain in effect.',
        ],
      },
      {
        id: 'disclaimers-and-limitation-of-liability',
        title: 'Disclaimers & limitation of liability',
        tldr: 'pebble is provided "as is" without warranties, and our liability is limited to the fullest extent allowed by law.',
        paragraphs: [
          'To the maximum extent permitted by applicable law, pebble and all content, AI outputs, code playground tools, and generated videos are provided on an "as is" and "as available" basis without warranties of any kind, whether express, implied, or statutory, including implied warranties of merchantability, fitness for a particular purpose, accuracy, or non-infringement.',
          'To the fullest extent permitted by law, [Team/Project Name] and its team members, contributors, and partners will not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of data, code, profits, grades, or goodwill arising out of or related to your use of pebble, even if advised of the possibility of such damages. Where liability cannot be excluded, our total aggregate liability for any claim relating to pebble will not exceed the greater of the amount you paid us in the twelve months preceding the claim or fifty dollars.',
        ],
      },
      {
        id: 'governing-law-and-disputes',
        title: 'Governing law & disputes',
        tldr: 'These terms are governed by the laws of [Jurisdiction], and we ask that you contact us first to try resolving any dispute informally.',
        paragraphs: [
          'These Terms of Service and any dispute arising out of or relating to them or your use of pebble are governed by the laws of [Jurisdiction], without regard to its conflict-of-law principles, except where mandatory local consumer protection laws apply.',
          'Before filing a formal legal claim, you agree to first contact us at [Support Email] with a brief description of the issue so we have an opportunity to resolve the concern informally within thirty days. If a dispute cannot be resolved informally, it will be brought exclusively in the competent courts located in [Jurisdiction], unless applicable law entitles you to bring claims in another forum.',
        ],
      },
      {
        id: 'changes-and-contact',
        title: 'Changes & contact',
        tldr: 'We will update the date and version when these terms change, and you can reach us anytime at [Support Email].',
        paragraphs: [
          'We may update these Terms of Service from time to time to reflect new features, legal requirements, or operational changes. When we make updates, we will revise the "Last updated" date and version number at the top of this page, and for material changes we may also provide a notice inside pebble or by email.',
          'Your continued use of pebble after updated terms take effect means you accept the revised terms. If you have questions about these Terms of Service or need support with your account, please contact [Team/Project Name] at [Support Email].',
        ],
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro:
      'This Privacy Policy explains how [Team/Project Name] collects, uses, stores, and protects your personal information and learning data when you use pebble. By creating an account or using pebble, you acknowledge the data practices described in this policy.',
    sections: [
      {
        id: 'acceptance',
        title: 'Acceptance',
        tldr: 'Using pebble or creating an account means you acknowledge how we collect and handle your data under this Privacy Policy.',
        paragraphs: [
          'By accessing pebble, registering an account, or submitting code, prompts, or messages through the platform, you confirm that you have read and understood this Privacy Policy and agree to the collection, storage, and processing of your information as described here.',
          'This Privacy Policy works alongside our Terms of Service. If you do not agree with these data practices, please do not create an account or submit information through pebble.',
        ],
      },
      {
        id: 'about-pebble',
        title: 'About pebble',
        tldr: 'pebble is an educational coding platform where your account stores your chats, pasted code, playground runs, and generated videos.',
        paragraphs: [
          'pebble is an educational website operated by [Team/Project Name] that helps learners understand code, data structures, and algorithms. To personalize your workspace, pebble allows you to create an account, paste code or coding problems, chat with an AI assistant, run code in an interactive playground, and generate animated explanation videos.',
          'Because learning happens across multiple sessions, your account profile, conversation history, code snippets, playground outputs, and generated videos are stored per account so you can access and review them whenever you sign back in.',
        ],
        bullets: [
          'Account registration data such as your name, email address, and sign-in method.',
          'Learning workspace data including pasted code, problem statements, AI chat messages, playground runs, and generated videos.',
          'Basic technical and session records such as browser storage tokens, timestamps, and error diagnostics needed to keep the site reliable.',
        ],
      },
      {
        id: 'eligibility-and-minimum-age',
        title: 'Eligibility & minimum age',
        tldr: 'pebble is not intended for anyone under [Minimum Age], and we delete underage personal data if we learn it was collected without proper consent.',
        paragraphs: [
          'pebble is intended only for individuals who are at least [Minimum Age] years old. We do not knowingly collect personal information from children or learners below [Minimum Age] without verifiable parental or guardian consent where required by law.',
          'If you are a parent or guardian and believe that someone under [Minimum Age] has created an account or shared personal information on pebble without appropriate permission, please contact us at [Support Email] so we can investigate and promptly remove the account and associated data.',
        ],
      },
      {
        id: 'accounts-and-security',
        title: 'Accounts & security',
        tldr: 'We collect your account details to authenticate you and protect your workspace with standard security safeguards.',
        paragraphs: [
          'When you register with email and password, we collect your full name, email address, and a securely hashed representation of your password. When you use Google sign-in, we receive basic profile details authorized by you, such as your name, email address, and account identifier, solely to create and authenticate your pebble account.',
          'We use administrative, technical, and organizational measures—including encrypted transport, access controls, and browser session tokens—to protect your account data against unauthorized access, loss, or alteration. Even with strong safeguards, no online system is completely immune to risk, so you should keep your password confidential and notify us immediately at [Support Email] if you suspect unauthorized account activity.',
        ],
        bullets: [
          'Email and password accounts store credentials securely and never in plain text.',
          'Google sign-in relies on OAuth tokens and never gives pebble access to your Google password.',
          'Local browser storage or cookies may be used to keep you signed in and remember interface preferences.',
        ],
      },
      {
        id: 'acceptable-use',
        title: 'Acceptable use',
        tldr: 'We monitor technical logs and rate limits to prevent malware, sandbox abuse, scraping, mass video automation, and harassment.',
        paragraphs: [
          'To protect pebble, our infrastructure, and our community of learners, we process limited operational, security, and abuse-prevention logs—such as request timestamps, rate-limit counters, IP addresses, and error events—whenever accounts interact with the site.',
          'We use this security data strictly to detect and prevent prohibited activities, investigate incidents, and enforce our Acceptable Use rules.',
        ],
        bullets: [
          'Detecting and blocking malware, exploit payloads, or harmful code submissions.',
          'Preventing playground sandbox abuse, resource exhaustion, and unauthorized network probing.',
          'Stopping automated scraping, bot traffic, and mass automated video generation.',
          'Investigating reports of harassment, abusive prompts, or unlawful activity.',
        ],
      },
      {
        id: 'your-content',
        title: 'Your content',
        tldr: 'You own the code and prompts you submit; we store and process them per account only to deliver and support pebble features.',
        paragraphs: [
          'You retain ownership of the code snippets, problem statements, chat prompts, and materials you paste or create inside pebble. We treat your saved chats, playground runs, and generated videos as private to your account unless you explicitly choose to export or share them.',
          'We store and process your content solely to operate pebble for you—displaying your history, running your code, generating AI explanations and videos, backing up your workspace, and troubleshooting issues when you ask for support. We do not sell your personal information or your submitted code to advertisers or data brokers.',
        ],
        bullets: [
          'You can delete individual sessions or request full deletion of your account content at any time.',
          'Avoid pasting sensitive personal data, passwords, API keys, or confidential employer code into chats or the playground.',
        ],
      },
      {
        id: 'ai-generated-content-and-videos',
        title: 'AI-generated content & videos',
        tldr: 'Your prompts and code are sent to AI and rendering workflows to produce educational answers and videos stored in your account.',
        paragraphs: [
          'When you ask the pebble AI assistant a question or generate an animated explanation video, the prompt, code snippet, and relevant conversation context are processed by AI models and video-rendering pipelines to create your educational response and animation.',
          'Generated explanations and video outputs are saved to your account history so you can replay and study them later. Because AI outputs can occasionally be inaccurate or incomplete, you should avoid including private personal details in prompts and always review AI-generated materials before sharing them externally.',
        ],
      },
      {
        id: 'code-execution-and-playground',
        title: 'Code execution & playground',
        tldr: 'Playground code runs in isolated sandboxes; inputs, outputs, and errors may be temporarily logged or saved to your account.',
        paragraphs: [
          'When you execute code in the pebble playground, your code and standard input are transmitted to an isolated execution environment to compile or interpret your program and return output, runtime metrics, or error messages.',
          'Execution snapshots or saved playground files linked to your account are stored so you can resume your work. Temporary execution logs may be retained briefly for debugging, crash recovery, and sandbox security monitoring, and are never used to harvest secrets—though you should never submit credentials or private personal information inside runnable code.',
        ],
      },
      {
        id: 'third-party-services',
        title: 'Third-party services',
        tldr: 'We share only the data needed with trusted providers for Google sign-in, AI/video generation, and cloud hosting.',
        paragraphs: [
          'To run pebble reliably, we rely on third-party service providers that process data on our behalf under appropriate confidentiality and security obligations:',
        ],
        bullets: [
          'Authentication providers such as Google sign-in, when you choose to log in using your Google account.',
          'AI model and video-rendering providers that process your prompts and code snippets to generate explanations and animated walkthroughs.',
          'Cloud hosting, database, and storage providers that host the pebble application and store account-linked workspaces.',
          'Legal or safety disclosures only when required to comply with valid law, court orders, or to protect the rights and safety of users and [Team/Project Name].',
        ],
      },
      {
        id: 'intellectual-property',
        title: 'Intellectual property',
        tldr: 'Protecting your privacy does not transfer our platform IP to you, nor does our hosting transfer ownership of your code to us.',
        paragraphs: [
          'All pebble software, interfaces, visual assets, and trademarks remain the intellectual property of [Team/Project Name] and its licensors, while you keep ownership of the code and prompts you submit.',
          'By providing the technical processing needed to store, render, and display your workspace data under this Privacy Policy, [Team/Project Name] claims no ownership over your personal learning materials, and your privacy rights remain separate from platform intellectual property rights.',
        ],
      },
      {
        id: 'availability-changes-and-termination',
        title: 'Availability, changes & termination',
        tldr: 'We keep your data while your account is active and let you export or delete it if you stop using pebble or close your account.',
        paragraphs: [
          'We retain your account profile, saved conversations, playground history, and generated videos for as long as your account remains active or as needed to provide you with pebble. If pebble features are updated, suspended, or discontinued, we will handle stored account data in accordance with this policy.',
          'You may request access to, correction of, export of, or deletion of your personal data and account at any time by emailing [Support Email]. Upon a verified deletion request or account termination, we will delete or anonymize your personal data and stored workspace content within a reasonable timeframe, except where limited retention is required by law, dispute resolution, or security backup cycles.',
        ],
      },
      {
        id: 'disclaimers-and-limitation-of-liability',
        title: 'Disclaimers & limitation of liability',
        tldr: 'We work hard to safeguard your data, but no internet service can guarantee absolute security against every external risk.',
        paragraphs: [
          'While [Team/Project Name] implements reasonable technical and organizational safeguards to protect your information, no method of internet transmission or electronic storage is completely risk-free. We cannot guarantee absolute security against unauthorized third-party intrusion or events beyond our reasonable control.',
          'To the fullest extent permitted by applicable law, [Team/Project Name] is not liable for indirect, incidental, or consequential damages arising from unauthorized access, third-party provider outages, or loss of data where we have maintained reasonable security practices.',
        ],
      },
      {
        id: 'governing-law-and-disputes',
        title: 'Governing law & disputes',
        tldr: 'This Privacy Policy is governed by [Jurisdiction] law, and you may also have local privacy rights depending on where you live.',
        paragraphs: [
          'This Privacy Policy and any privacy-related dispute between you and [Team/Project Name] are governed by the laws of [Jurisdiction], without regard to conflict-of-law rules, subject to any mandatory data protection or consumer privacy laws in your place of residence.',
          'Depending on your region, you may have rights to access, correct, delete, restrict, or object to certain processing of your personal information, or to withdraw consent where processing relies on consent. Please contact us first at [Support Email] so we can address your request promptly and amicably.',
        ],
      },
      {
        id: 'changes-and-contact',
        title: 'Changes & contact',
        tldr: 'We will update the date and version when this policy changes, and you can email [Support Email] with any privacy questions.',
        paragraphs: [
          'We may revise this Privacy Policy from time to time as pebble evolves or legal requirements change. Whenever we make updates, we will update the "Last updated" date and version number at the top of this page, and for significant changes we may notify you within pebble or via your account email.',
          'If you have questions about this Privacy Policy, want to exercise your privacy rights, or need help deleting your account data, please contact [Team/Project Name] at [Support Email].',
        ],
      },
    ],
  },
};
  export const aboutContent= {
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