// Company facts used across the site. Change them here and rebuild.
export const site = {
  origin: 'https://eduantum.online',
  name: 'Eduantum Technologies',
  email: 'support@eduantum.online',
  address: ['6, Pragathi Nagar', 'Chikkathogur Main Road, Hosa Road', 'Electronic City, Bengaluru 560100'],
  founder: 'Amrutha Bindu M',
  founderRole: 'CEO and Founder',
  tutehop: 'https://tutehop.eduantum.online',
  year: 2026,
  updated: '27 December 2026',
};

export const nav = [
  ['/services/', 'Services'],
  ['/products/', 'Products'],
  ['/about/', 'About'],
  ['/learning/', 'Learning'],
];

// Old addresses that must keep working after the relaunch.
export const redirects = {
  '/work/': '/products/',
  '/domains/': '/learning/',
  '/how-it-works/': '/learning/',
};

export const services = [
  {
    slug: 'app-development',
    name: 'App development',
    short: 'Turn an idea into an app people can use. We define the first release with you, design the screens and build the core features.',
    title: 'From an idea to a first release people can use.',
    lead: 'We help founders and businesses decide what an app should do first, design how people move through it, and build it for launch.',
    description: 'App development for startups and businesses: product scoping, app flows, interactive prototypes, development and launch preparation.',
    does: [
      ['Product scoping', 'We list the people who will use the app, the tasks they need to finish, and the smallest set of features that makes the first release useful.'],
      ['App flows and prototypes', 'You review clickable screens before development starts, while changes are still quick to make.'],
      ['Development', 'We build the agreed features, including the accounts, data and admin screens that sit behind them.'],
      ['Launch preparation', 'We test the main tasks on different phones and screen sizes, fix what we find, and prepare the release.'],
    ],
    examples: ['The first version of a startup product', 'A customer-facing mobile app', 'A tool that simplifies a recurring task'],
    faqs: [
      ['Do I need a full specification?', 'No. Describe the problem and the people you want to help. Working out what the first version includes is part of the project.'],
      ['Can you improve an app I already have?', 'Yes. Send us a link or a few screenshots and tell us which part is not working for your users.'],
      ['Can the app grow after launch?', 'That is why we keep the first release focused. Features left for later are written down, so you can choose the next ones once people have used the app.'],
    ],
  },
  {
    slug: 'web-design',
    name: 'Web design',
    short: 'Give your business a clear, credible home online, with a responsive website that helps visitors find information and get in touch.',
    title: 'A website your customers can find their way around.',
    lead: 'We plan the pages, write the structure, design the look and build a site that reads well on a phone and a desktop.',
    description: 'Responsive website design and development: site structure, content planning, visual design, accessibility and launch checks.',
    does: [
      ['Site structure', 'We work out what each visitor is looking for and arrange the pages so they reach it in as few steps as possible.'],
      ['Content planning', 'We help decide what each page needs to say, what to cut, and which photos or details you still need to collect.'],
      ['Visual design and build', 'The design is made for your business and built to adapt to phones, tablets and desktops.'],
      ['Accessibility and launch checks', 'We check contrast, keyboard use, links, forms, page titles and loading before the site goes live.'],
    ],
    examples: ['A multi-page business website', 'A product launch page', 'A redesign that makes an existing site easier to use'],
    faqs: [
      ['I already have a domain and email. Will they be affected?', 'A new website does not need to change your email. We check your domain settings first and leave the mail records as they are.'],
      ['Who provides the text and photos?', 'You know your business best, so we start from what you have. We help shape it into pages and tell you early what is missing.'],
      ['Can you redesign one part of a site?', 'Yes. If one page or form is causing the trouble, that can be the whole project.'],
    ],
  },
  {
    slug: 'data-analysis',
    name: 'Data analysis',
    short: 'Make sense of business data. We organise your records, look for trends and present findings that support a decision.',
    title: 'Answers from the records you already keep.',
    lead: 'We start with the decision you need to make, then clean the data, look for patterns and explain what the results do and do not support.',
    description: 'Business data analysis: data cleaning, trend comparisons, charts, dashboards and summary reports.',
    does: [
      ['Data cleaning and validation', 'We find duplicates, gaps and entries that disagree, and record what was changed so the numbers can be trusted.'],
      ['Exploratory analysis', 'We compare periods, products, places or customer groups to see where the real differences are.'],
      ['Charts and dashboards', 'You get views that answer your regular questions, without rebuilding a spreadsheet each time.'],
      ['Summary reports', 'We write up the findings in plain language, with the limits of the data stated next to them.'],
    ],
    examples: ['A monthly sales dashboard', 'A customer feedback summary', 'An analysis of operating costs over time'],
    faqs: [
      ['My data is spread over several spreadsheets. Is that a problem?', 'No. Bringing records together and checking them is usually the first part of the work.'],
      ['Should I send my data with the first enquiry?', 'Please don’t. Tell us what kind of records you have and the question you want answered. We will agree how to share files before you send any.'],
      ['What if the data cannot answer my question?', 'We will say so, and tell you what you would need to start recording to answer it.'],
    ],
  },
];

export const steps = [
  ['Define the scope', 'Tell us who you want to reach, the problem you are solving, and what a useful first release needs to include.'],
  ['Design the experience', 'Review the page structure or app flows early, so decisions are made before development starts.'],
  ['Build and check', 'We build the agreed scope and test it on different screen sizes.'],
  ['Prepare for launch', 'We go through the launch checks with you, and list what is worth doing next.'],
];

export const generalFaqs = [
  ['What should I send in my first enquiry?', 'Tell us what you want to build, who it is for, and when you would like to launch. If you have an existing website, sketches or examples you like, include those too.'],
  ['Can I get in touch if I only have an idea?', 'Yes. Describe the problem you want to solve and the people you want to reach. That is enough to start discussing what a first version could include.'],
  ['How do cost and timing get decided?', 'They depend on the number of features or pages, the content you already have, and the work needed before launch. We discuss those details when defining the scope.'],
];

export const learning = [
  ['Python with AI', 6, ['Basic syntax and logic', 'Object-oriented programming and libraries', 'AI integration and automation']],
  ['Modern web development', 8, ['Frontend foundations', 'React and state management', 'Full-stack development and API integration']],
  ['Human resource management', 5, ['Talent acquisition', 'Compensation and benefits', 'Strategic HR and leadership']],
  ['Aptitude and reasoning', 4, ['Quantitative analysis', 'Logical deduction', 'Data interpretation']],
  ['Digital marketing', 4, ['SEO and organic search', 'Paid advertising and SEM', 'Analytics and strategy']],
];
