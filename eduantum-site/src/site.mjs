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
  ['/platforms/', 'What we build'],
  ['/process/', 'How we work'],
  ['/about/', 'About'],
];

// Addresses from the previous website that must keep working.
export const redirects = {
  '/work/': '/products/',
  '/domains/': '/learning/',
  '/how-it-works/': '/learning/',
  '/ideas/': '/platforms/',
  '/services/app-development/': '/services/edtech-platform-building/',
  '/services/web-design/': '/services/edtech-platform-building/',
  '/services/data-analysis/': '/services/edtech-services/',
};

export const services = [
  {
    slug: 'edtech-platform-building',
    name: 'EdTech platform building',
    short: 'We design and build education platforms from the ground up: a mobile app, a website, a web platform, or all of them working together.',
    title: 'Your education platform, built from the ground up.',
    lead: 'Bring an idea, a syllabus or a coaching centre that has outgrown WhatsApp groups. We turn it into a platform your students, parents and teachers can use.',
    description: 'EdTech platform building for tutors, coaching centres, schools and education startups: learning apps, tutoring platforms, course websites and admin panels.',
    does: [
      ['Platform planning', 'We work out who will use the platform, what each person needs to finish, and the smallest first release that is useful to them.'],
      ['Learning experience design', 'You try clickable screens for students, parents and teachers before development starts, while changes are still quick to make.'],
      ['App and website development', 'We build the agreed features for phones and browsers, with the accounts, content and records that sit behind them.'],
      ['Testing and launch', 'We try the main tasks on different phones and screen sizes, fix what we find, and prepare the release.'],
    ],
    examples: ['The first version of an EdTech startup’s product', 'An app for a coaching centre or tuition business', 'A website where students find and join courses'],
    faqs: [
      ['Do I need an app, a website or both?', 'It depends on what people do with it. Students who practise every day are well served by an app, while parents comparing courses usually start on a website. We help you choose what to build first, and the other can follow.'],
      ['Do I need a full specification?', 'No. Tell us who will learn, who will teach and what happens today. Working out what the first version includes is part of the project.'],
      ['Have you built an education platform before?', 'Yes. Tutehop, our own platform for booking home and online tutors, is live. You can open it and try it yourself.'],
      ['Can the platform grow after launch?', 'That is why we keep the first release focused. Features left for later are written down, so you can choose the next ones once students have used it.'],
    ],
  },
  {
    slug: 'edtech-services',
    name: 'EdTech services',
    short: 'Already teaching, or already have a platform? We help you plan it, improve it, move your lessons online and understand how students are doing.',
    title: 'Help for the teaching you already do.',
    lead: 'You don’t always need a new platform. We can help with just the parts that are holding students back.',
    description: 'EdTech services for education teams: product planning, improving an existing platform, putting courses online, and learning data and reports.',
    does: [
      ['EdTech product planning', 'We help you decide who the product is for, what to build first and what can wait, before you spend money on development.'],
      ['Improving an existing platform', 'We go through your app or website as a student, parent and teacher would, then redesign the steps where people get stuck.'],
      ['Putting courses online', 'We organise your notes, videos and tests into lessons that students can follow in order, on a phone or a laptop.'],
      ['Learning data and reports', 'We bring attendance, scores and homework together, so teachers can see who needs help and parents can follow progress.'],
    ],
    examples: ['A learning app that students stop using after a week', 'Years of notes and recordings that need a structure', 'Attendance and marks spread over many spreadsheets'],
    faqs: [
      ['Can you work on a platform someone else built?', 'Often, yes. Send us a link or a few screenshots and tell us what is not working. We will look at it first and say honestly whether to improve it or start again.'],
      ['Do you write the course content?', 'The subject knowledge stays with you and your teachers. We help arrange it into lessons, and tell you early what is missing.'],
      ['Our records are spread over several spreadsheets. Is that a problem?', 'No. Bringing records together and checking them is usually the first part of the work.'],
    ],
  },
];

export const steps = [
  {
    name: 'Define the scope',
    text: 'We agree who will learn, who will teach, and what a useful first release needs to include.',
    you: 'Tell us how teaching works today, and share anything you already have, such as a syllabus, sketches or an existing app.',
    we: 'Ask questions, separate what is essential from what can wait, and write the scope down.',
    get: 'A written scope with the features for the first release, and the cost and timing that go with it.',
  },
  {
    name: 'Design the experience',
    text: 'You see the screens for students, parents and teachers early, while changes are still quick to make.',
    you: 'Click through them the way a student or parent would, and tell us where you hesitate.',
    we: 'Plan the structure, write the key labels and headings, and design the screens for phone and desktop.',
    get: 'Designs you have reviewed, so the main decisions are made before development starts.',
  },
  {
    name: 'Build and check',
    text: 'We build the agreed scope, and test it on different screen sizes as we go.',
    you: 'Try working versions with a few teachers, and send us your lessons, photos and fee details.',
    we: 'Develop the features, connect the records behind them, and fix what testing turns up.',
    get: 'A working version you can use yourself before any student sees it.',
  },
  {
    name: 'Prepare for launch',
    text: 'We go through the launch checks with you, then open the platform to your students.',
    you: 'Give the final approval, and decide who in your team looks after it.',
    we: 'Check sign-in, lessons, forms and phone layouts, and set up the domain without disturbing your email.',
    get: 'A live app, website or platform, and a list of what is worth doing next.',
  },
];

export const generalFaqs = [
  ['What should I send in my first enquiry?', 'Tell us who you teach, what you want to build or improve, and when you would like to launch. If you have an existing app, website, syllabus or sketches, mention those too.'],
  ['Can I get in touch if I only have an idea?', 'Yes. Describe the problem you want to solve and the students you want to reach. That is enough to start discussing what a first version could include.'],
  ['How do cost and timing get decided?', 'They depend on the number of features, whether you need an app, a website or both, and how much of your content is ready. We discuss those details when defining the scope.'],
  ['Can we start small?', 'Yes, and we usually suggest it. One subject or one batch gets real feedback sooner, and that feedback is the best guide to what comes next.'],
  ['What about student information?', 'We agree what the platform needs to collect and who can see it before we build it. Please don’t send student records with a first enquiry.'],
];

// Who the company works with.
export const audiences = [
  { id: 'tutors', name: 'Tutors and tuition teachers', title: 'Spend the evening teaching, not messaging', text: 'You handle timetables, fees and doubts over calls and chat. A simple app or website can take bookings, keep each student’s notes and remind parents about fees.', parts: ['A page where parents can see your subjects and book a trial', 'Class timings, homework and fees in one place', 'Notes for every student, ready before the class'] },
  { id: 'coaching', name: 'Coaching centres', title: 'Run every batch from one screen', text: 'More batches mean more registers, more phone calls and more spreadsheets. A platform keeps teachers, students and the office looking at the same information.', parts: ['Batches, timetables and attendance', 'Online tests with results by topic', 'Fee records and reminders'] },
  { id: 'schools', name: 'Schools and colleges', title: 'Keep parents informed without another circular', text: 'Homework, notices and marks often reach parents late or not at all. A portal gives them one place to look, and gives teachers one place to update.', parts: ['Homework and notices by class', 'Marks and attendance for each student', 'A public website with admissions information'] },
  { id: 'startups', name: 'EdTech startups', title: 'Get a first version in front of real students', text: 'You have an idea for how people could learn better. We help you cut it down to a first release, build it and put it in front of students.', parts: ['A first release small enough to finish', 'Student, teacher and admin sides planned together', 'A written list of what to build next'] },
  { id: 'trainers', name: 'Training companies', title: 'Turn a workshop into a course people can return to', text: 'A good workshop ends when the day does. An online course lets people go over it again, and shows you who has finished.', parts: ['Lessons with video, notes and exercises', 'Progress for each learner or team', 'Certificates issued on completion'] },
];

// Kinds of platform the company can build. These are examples, not client work.
export const platforms = [
  { id: 'tutoring', name: 'Tutoring platforms', title: 'Help families find the right tutor', text: 'Parents compare tutors, see fees and book a class. Tutors manage requests, classes and earnings on their side. Our own Tutehop works this way.', parts: ['Search by subject, class and area', 'Bookings, payments and chat', 'A review step before tutors appear'], as: 'Parent app, tutor app and admin panel', ui: 'tutors' },
  { id: 'learning', name: 'Learning apps', title: 'Lessons that pick up where a student left off', text: 'Short lessons in a clear order, with notes and practice after each one. Students always know what to do next, even with ten minutes to spare.', parts: ['Video, notes and practice together', 'Progress saved across devices', 'Lessons your teachers can add and edit'], as: 'Mobile app with a teacher website', ui: 'course' },
  { id: 'live', name: 'Live class platforms', title: 'The whole day’s classes, one tap away', text: 'Students see today’s timetable and join from there. The recording and homework appear in the same place after class.', parts: ['A timetable for every batch', 'Joining links that students don’t have to search for', 'Recordings and homework after class'], as: 'App or website', ui: 'live' },
  { id: 'tests', name: 'Test and practice platforms', title: 'Practice that shows what to study next', text: 'Students take timed tests on a phone or laptop. Results are sorted by topic, so a low score turns into a plan for the week.', parts: ['Question banks by subject and level', 'Timed tests with instant results', 'Weak topics shown to student and teacher'], as: 'App or website', ui: 'quiz' },
  { id: 'centre', name: 'Coaching centre systems', title: 'Attendance and batches in one place', text: 'Teachers mark attendance on a phone. The office sees every batch, and nobody has to copy a register into a spreadsheet at night.', parts: ['Batches and timetables', 'Attendance in a few taps', 'Fees due and fees received'], as: 'Teacher app and office website', ui: 'attendance' },
  { id: 'parents', name: 'School and parent portals', title: 'A week at school, in one short view', text: 'Parents see attendance, homework and marks without calling the school. Teachers send one update instead of thirty messages.', parts: ['A weekly summary for each child', 'Homework, notices and marks', 'Messages to the class teacher'], as: 'Website, with an app if you need one', ui: 'week' },
];

export const learning = [
  ['Python with AI', 6, ['Basic syntax and logic', 'Object-oriented programming and libraries', 'AI integration and automation']],
  ['Modern web development', 8, ['Frontend foundations', 'React and state management', 'Full-stack development and API integration']],
  ['Human resource management', 5, ['Talent acquisition', 'Compensation and benefits', 'Strategic HR and leadership']],
  ['Aptitude and reasoning', 4, ['Quantitative analysis', 'Logical deduction', 'Data interpretation']],
  ['Digital marketing', 4, ['SEO and organic search', 'Paid advertising and SEM', 'Analytics and strategy']],
];
