// Pieces of interface used as illustrations. They are drawn in HTML and filled with sample data.
export const logo = (tag = 'span') => `<${tag} class="logo">eduantum<i>.</i></${tag}>`;
export const mark = '<img class="bigmark" src="/assets/mark.svg" width="602" height="505" alt="">';
const tick = '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10"/><path d="m5.8 10.4 2.9 2.8 5.6-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const arrow = '<svg class="arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 4.5 16.5 10 11 15.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const phone = (img, alt, cls = '', eager = false) => `<div class="phone ${cls}"><img src="/assets/app/${img}.webp" width="585" height="1200" alt="${alt}"${eager ? '' : ' loading="lazy"'}></div>`;
export const person = (img, w, h, alt, cls = '', eager = false) => `<img class="person ${cls}" src="/assets/people/${img}.webp" width="${w}" height="${h}" alt="${alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`;

const deco = (cls, inner) => `<div class="ui ${cls}" aria-hidden="true">${inner}</div>`;
const bars = (v, hot) => `<div class="bars">${v.map((n, i) => `<i style="height:${n}%"${i === hot ? ' class="hot"' : ''}></i>`).join('')}</div>`;

export const classesCard = (cls = '') => deco(cls, `<small>Classes this week</small><b class="num">48</b>${bars([42, 55, 48, 66, 60, 100, 82], 5)}<div class="axis"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>`);
export const readyCard = (cls = '') => deco(cls, `<b>Ready for students</b><ul>${['Lessons uploaded', 'Tests scheduled', 'Parents invited'].map((t) => `<li>${tick}${t}</li>`).join('')}</ul>`);
export const joinedCard = (cls = '') => deco('row ' + cls, `<span class="badge">1</span><div><b>New student</b><small>Joined Class 9 Maths, just now</small></div>`);
export const codeCard = (cls = '') => deco(cls, `<small>Today’s start code</small><b class="code">8048</b>`);
export const chatCard = (cls = '') => deco('chat ' + cls, `<p>Can we move Friday’s class to 6?</p><p class="me">Yes, 6 works for me.</p>`);
export const briefCard = (cls = '') => deco('chat ' + cls, `<p>We’d like to open before the new term.</p><p class="me">Let’s see what fits in the first release.</p>`);
export const feeCard = (cls = '') => deco('row ' + cls, `${tick}<div><b>Class completed</b><small>Fee released to the tutor</small></div>`);

export const site = (cls = '') => `<div class="browser ${cls}" aria-hidden="true"><div class="bar"><i></i><i></i><i></i><span>youracademy.example</span></div><div class="view"><div class="vnav"><b>Oakline Academy</b><span>Courses</span><span>Teachers</span><span>Contact</span></div><div class="vhero"><div><strong>Maths and science in small batches</strong><p>After-school classes for Class 8 to 10.</p><em>Book a trial class</em></div><div class="vpic"><img src="/assets/people/lesson.webp" width="1142" height="652" alt="" loading="lazy"></div></div><div class="vrow"><span>Class 8</span><span>Class 9</span><span>Class 10</span></div></div></div>`;

export const dashboard = (cls = '') => `<div class="dash ${cls}" aria-hidden="true"><div class="dtop"><b>Class overview</b><span>October</span></div><div class="dnums"><div><small>Students</small><b>186</b></div><div><small>Attendance</small><b>91%</b></div><div><small>Homework in</small><b>78%</b></div></div><div class="dmain"><div><small>Average score by test</small>${bars([58, 64, 61, 88, 100], 4)}<div class="axis"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div></div><div><small>Topics to revise</small><ul class="hb">${[['Fractions', 100], ['Ratios', 74], ['Linear equations', 61], ['Geometry', 40]].map(([n, w]) => `<li><span>${n}</span><i style="width:${w}%"></i></li>`).join('')}</ul></div></div></div>`;

const rows = (items) => `<ul class="att">${items.map(([n, v, c]) => `<li>${n}<span${c ? ` class="${c}"` : ''}>${v}</span></li>`).join('')}</ul>`;
const minis = {
  tutors: `<b>Maths tutors near you</b>${rows([['Meera, 0.4 km', '₹350'], ['Arjun, 0.9 km', '₹400'], ['Sana, 1.2 km', '₹300']])}<em>Book a trial class</em>`,
  course: `<b>Lesson 4: Fractions</b><ol class="trail"><li class="done">Watch, 6 minutes</li><li class="done">Read the notes</li><li class="now">Practise, 8 questions</li><li>Quick check</li></ol><em>Continue</em>`,
  live: `<b>Today’s classes</b>${rows([['4 pm Algebra', 'Recording', 'yes'], ['5 pm Science', 'Live now', 'no'], ['6 pm English', 'Later']])}<em>Join Science</em>`,
  quiz: `<small>Question 7 of 20</small><b>What is 15% of 240?</b><div class="slots opts">${['24', '32', '36', '40'].map((t) => `<span class="${t === '36' ? 'on' : ''}">${t}</span>`).join('')}</div><em>Next question</em>`,
  attendance: `<b>Class 9 Maths, 5 pm</b>${rows([['Diya', 'Present', 'yes'], ['Kabir', 'Present', 'yes'], ['Nila', 'Absent', 'no'], ['Rohan', 'Present', 'yes']])}`,
  week: `<b>Diya’s week</b>${rows([['Attendance', '5 of 5', 'yes'], ['Homework', '3 of 4'], ['Science test', '18 of 20', 'yes']])}<em>Message the teacher</em>`,
};
export const mini = (k) => deco('mini', minis[k]);
