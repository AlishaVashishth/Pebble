/**
 * Content configuration for the pebble landing experience.
 * All user-facing strings and data are kept in this file for easy replacement.
 */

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
    copyright: `© ${new Date().getFullYear()} pebble. All rights reserved.`,
    legal: [
      { label: 'Privacy Policy', href: '#' },
      { label: 'Terms of Service', href: '#' },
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

export const howItWorksContent: {
  titleBefore: string;
  titleAccent: string;
  capabilities: HowItWorksCapability[];
  steps: { number: string; title: string; description: string }[];
  cta: string;
  ctaLoggedIn: string;
} = {
  titleBefore: 'How to',
  titleAccent: 'Visualize',
  // capabilities: [
  //   {
  //     icon: 'code',
  //     title: 'Paste your code',
  //     description:
  //       'Drop in any function or full solution and get a step-by-step animated video of how it runs.',
  //   },
  //   {
  //     icon: 'message',
  //     title: 'Ask about any topic',
  //     description:
  //       "Type something like 'explain linked lists' and a short video lesson is generated for you.",
  //   },
  //   {
  //     icon: 'file',
  //     title: 'Paste a problem statement',
  //     description:
  //       'Get a visual walkthrough of the approach, from brute force to the optimal solution.',
  //   },
  //   {
  //     icon: 'clock',
  //     title: 'Understand complexity',
  //     description:
  //       'See why it is O(n) or O(log n) as the video plays, with the reasoning explained in plain English.',
  //   },
  // ],
  steps: [
    {
      number: '01',
      title: 'Paste your problem',
      description:
        'Drop in any LeetCode problem or your own code. pebble reads it and picks the right approach.',
    },
    {
      number: '02',
      title: 'Watch it run',
      description:
        'See every step animate: pointers move, bars swap, values update, one line at a time.',
    },
    {
      number: '03',
      title: 'Step, rewind, learn',
      description:
        'Pause, rewind and replay at your own speed until every move clicks.',
    },
  ],
  cta: 'Start Visualizing',
  ctaLoggedIn: 'Open chatbot',
};

export const readyToLearnContent = {
  label: 'ASK ANYTHING',
  subtitle:
    'Follow every step, pointer, and call stack in motion so tricky algorithms click on the first try.',
  questions: [
    'Explain linked list',
    'What is the time complexity of a queue?',
    'Why is binary search O(log n)?',
    "Stack vs queue: what's the difference?",
    'How does BFS differ from DFS?',
    'Explain recursion with an example',
    'When should I use dynamic programming?',
    'What is a hash collision?',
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
      name: 'Team Member 1 Name',
      role: 'Role / Title',
      bio: 'Short bio goes here - 2 lines about what she built and what she loves about code.',
      skills: ['Skill 1', 'Skill 2', 'Skill 3'],
      photo: '',
      socials: { linkedin: '#', github: '#', email: '#' },
    },
    {
      id: 'member-2',
      variant: 1,
      name: 'Team Member 2 Name',
      role: 'Role / Title',
      bio: 'Short bio goes here - 2 lines about what she built and what she loves about code.',
      skills: ['Skill 1', 'Skill 2', 'Skill 3'],
      photo: '',
      socials: { linkedin: '#', github: '#', email: '#' },
    },
    {
      id: 'member-3',
      variant: 2,
      name: 'Team Member 3 Name',
      role: 'Role / Title',
      bio: 'Short bio goes here - 2 lines about what she built and what she loves about code.',
      skills: ['Skill 1', 'Skill 2', 'Skill 3'],
      photo: '',
      socials: { linkedin: '#', github: '#', email: '#' },
    },
    {
      id: 'member-4',
      variant: 3,
      name: 'Team Member 4 Name',
      role: 'Role / Title',
      bio: 'Short bio goes here - 2 lines about what she built and what she loves about code.',
      skills: ['Skill 1', 'Skill 2', 'Skill 3'],
      photo: '',
      socials: { linkedin: '#', github: '#', email: '#' },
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