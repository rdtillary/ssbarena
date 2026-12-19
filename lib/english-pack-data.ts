// English Fluency Pack: 30 days x 30 minutes. SERVER ONLY (imported by the day API route, never by a page).
// Word:      "word|meaning|example"
// Quiz:      "question|correct answer|wrong|wrong|wrong"
// Interview: "question|what a good answer covers|sample answer"
interface Raw {
  note: string;
  s: string; // speaking prompt
  sec: number; // target seconds for one take
  tip: string;
  w: string[];
  q: string[];
  i: string[];
}

const DAYS: Raw[] = [
  { // 1
    note: 'Use the present simple for facts about you (I live, I study). Keep every sentence under 15 words. Short and clear beats long and confused.',
    s: 'Introduce yourself in 60 seconds: name, hometown, family, education, one hobby and one ambition.', sec: 60,
    tip: 'Order: name, place, family, studies, hobby, aim. Take a breath after every sentence.',
    w: ['Aspire|to strongly want to achieve something|I aspire to become an Army officer.', 'Diligent|hardworking and careful|He is a diligent student.', 'Humble|not proud; modest|Despite his success, he stayed humble.', 'Resilient|able to recover quickly from difficulty|She is resilient and never gives up.', 'Punctual|always on time|A good officer is always punctual.'],
    q: ['She ___ in Lucknow with her parents.|lives|live|living|is live', 'My father ___ a teacher.|is|are|am|be', 'Synonym of DILIGENT|Hardworking|Lazy|Careless|Rude'],
    i: ['Tell me about yourself.|Name, place, family, studies, hobby, aim. Stay under one minute.|My name is Rahul Verma. I am from Lucknow. I live with my parents and younger sister. I am studying B.Sc at Lucknow University. I enjoy cricket, and I want to become an Army officer.', 'Where are you from? Tell me about your city.|Name the place, one famous thing, and one thing you like about it.|I am from Lucknow, the capital of Uttar Pradesh. It is famous for its culture and food. I like it because people are polite and helpful.', 'What is your biggest aim in life?|Be specific and positive, and give a reason.|I want to serve the nation as an officer. The discipline of men in uniform has always inspired me, and I want to earn that respect.'],
  },
  { // 2
    note: 'Present simple is for routines (I wake up at 5). Link your day with time words: first, then, after that, in the evening, finally.',
    s: 'Describe your whole day from waking up to sleeping, using at least five time words.', sec: 90,
    tip: 'Use: first, then, after that, in the afternoon, finally.',
    w: ['Routine|a fixed daily pattern of activities|My routine starts with a morning run.', 'Schedule|a plan of times for tasks|I follow a strict study schedule.', 'Consistent|doing something regularly in the same way|Consistent practice improves fluency.', 'Prioritise|to put the most important things first|I prioritise tough subjects in the morning.', 'Rejuvenate|to make fresh and energetic again|A short walk rejuvenates me.'],
    q: ['I ___ up at 5 every morning.|wake|wakes|waking|woke', 'He ___ his homework when I called.|was doing|did|is doing|does', 'Choose the correct sentence|I usually go for a run in the morning.|I usually going for a run in the morning.|I am usually go for a run.|I usually goes for a run.'],
    i: ['Describe your daily routine.|Use time order. Include study, exercise and rest.|I wake up at 5 and exercise for an hour. After breakfast I study till afternoon. In the evening I play football, and at night I revise and sleep by 10.', 'How do you manage your time?|Mention a plan, priorities and discipline.|I make a daily plan and finish the most important task first. I keep fixed hours for study and exercise, so nothing is left for the last moment.', 'What time do you wake up and why?|Give the time and a reason connected to discipline.|I wake up at 5 because the morning is calm. It gives me time for exercise and keeps my whole day organised.'],
  },
  { // 3
    note: "Possessives show relations: my father's job, my sister's age. Say 'My father is a farmer', never 'My father he is farmer'.",
    s: 'Speak about every member of your family: who they are, what they do, and one quality you admire in each.', sec: 90,
    tip: 'One sentence for the person, one for the work, one for the quality.',
    w: ['Guardian|a person who protects or takes care of someone|My uncle is my guardian.', 'Sibling|a brother or sister|I have one younger sibling.', 'Supportive|giving help and encouragement|My family is very supportive.', 'Sacrifice|giving up something valuable for others|My parents made many sacrifices for my education.', 'Heritage|traditions passed down in a family or nation|We are proud of our heritage.'],
    q: ['My sister ___ a nurse.|is|are|have|do', "Correct sentence|My father's name is Ramesh.|My father name are Ramesh.|My fathers name is Ramesh.|My father's name are Ramesh.", 'Meaning of SACRIFICE|Giving up something for others|Winning a prize|Taking a rest|Buying a gift'],
    i: ['Tell me about your family.|Members, occupations, one quality each. Keep it warm and simple.|There are five of us. My father is a farmer, my mother is a homemaker, and my brother studies engineering. My father taught me hard work, and my mother taught me patience.', 'Who is the most influential person in your family?|Pick one person and give two reasons with an example.|My father. He works hard without complaint, and he always keeps his word. Seeing him taught me to be responsible.', 'What does your father do? Are you satisfied with his work?|Respect the profession and say what you learned from it.|He runs a small shop. I respect his honesty and hard work. Every profession is worthy if it is done sincerely.'],
  },
  { // 4
    note: "Past simple is for finished events: I went, I saw, I felt. Add a feeling and a lesson: 'I felt nervous, but I learned that...'",
    s: 'Describe the most memorable day of your life: what happened, how you felt, what you learned.', sec: 90,
    tip: 'Keep every verb in the past tense. End with the lesson.',
    w: ['Memorable|worth remembering|It was a memorable trip.', 'Overcome|to defeat a problem or fear|I overcame my fear of speaking.', 'Challenge|a difficult task that tests you|Trekking was a real challenge.', 'Realise|to understand clearly|I realised that teamwork matters.', 'Incident|an event, often an unusual one|An incident on the road changed my thinking.'],
    q: ['Yesterday I ___ to the library.|went|go|gone|going', 'She ___ the exam last year.|passed|pass|has passed|passing', 'Synonym of OVERCOME|Defeat|Ignore|Lose|Avoid'],
    i: ['Tell me about a memorable incident in your life.|Situation, action, feeling, lesson, all in past tense.|Last year our bus broke down at night on a trek. I stayed calm, organised the group and called for help. I learned that panic solves nothing, but a plan does.', 'What was the happiest moment of your life?|Be genuine and explain why it mattered.|It was when I won the district-level race. I had trained for months, so the win felt earned. It taught me that effort is never wasted.', 'Have you ever helped someone in trouble?|A small, real example is better than a grand story.|Once an old man fell near my house. I helped him up, gave him water and took him to a clinic. I felt it was simply my duty.'],
  },
  { // 5
    note: "Say 'I am studying' for ongoing, 'I have completed' for finished. Give reasons with because and so that: I chose science because I enjoy solving problems.",
    s: 'Speak about your education so far: schools, subjects you like, subjects you find hard, and why.', sec: 90,
    tip: 'Be honest about the hard subject, then say what you are doing about it.',
    w: ['Curriculum|the subjects taught in a school or college|The curriculum includes science and maths.', 'Proficient|skilled and competent|I am proficient in mathematics.', 'Elective|an optional subject you choose|I picked economics as an elective.', 'Scholarship|money awarded for good academic work|He won a merit scholarship.', 'Aptitude|natural ability for something|She has an aptitude for languages.'],
    q: ['I have ___ my graduation in 2024.|completed|complete|completing|completes', 'I chose science ___ I enjoy solving problems.|because|so|but|or', 'She is interested ___ music.|in|on|at|for'],
    i: ['Why did you choose your stream or subject?|Interest, ability, link to your goal.|I chose science because I enjoy logic and experiments. It also builds analytical thinking, which an officer needs.', 'Which subject do you like most and why?|Subject, reason, example.|I like geography. I enjoy maps and understanding how terrain affects life. It also connects with defence planning.', 'What are your academic weak points and how are you working on them?|Name one honestly and show action.|I find chemistry numericals hard. I practise ten problems daily and ask my teacher when I am stuck. My scores have improved.'],
  },
  { // 6
    note: "Use 'I will' for decisions and 'I am going to' for plans: I am going to join the NDA. Add a timeline: in five years, by the age of 30.",
    s: 'Speak about your goals: the next one year, five years and ten years, and why you want to be an officer.', sec: 90,
    tip: 'Move forward in time. One clear sentence per time period.',
    w: ['Ambition|a strong desire to achieve something|His ambition is to lead a battalion.', 'Commitment|dedication to a cause or task|The armed forces need total commitment.', 'Vision|a clear idea of the future you want|She has a clear vision for her career.', 'Endeavour|a serious attempt or effort|I will make every endeavour to succeed.', 'Fulfil|to achieve or complete|I want to fulfil my father\'s dream.'],
    q: ['I ___ join the Army after graduation.|am going to|going|will be go|am go', 'Choose the correct|By 2030 I hope to become an officer.|By 2030 I hoping to become an officer.|By 2030 I hope becoming an officer.|By 2030 I hopes to be officer.', 'Antonym of AMBITION|Apathy|Desire|Goal|Hope'],
    i: ['What are your plans for the next five years?|Specific milestones, in order.|Within a year I will clear my exams. After training I want to serve with sincerity in a field unit, and in five years I want to be a capable, trusted junior leader.', 'Where do you see yourself in ten years?|Realistic, not fantasy.|In ten years I see myself as an experienced officer, leading a team and still learning. I also want to mentor young cadets.', 'What if you are not selected this time?|Show resilience and an action plan.|I will analyse my weak points, work on them and appear again. My aim is not one attempt; it is to become fit to serve.'],
  },
  { // 7
    note: "Review week. Join introduction, routine, family, past and future into one smooth talk with linkers: 'Moving on to...', 'Besides that...', 'Coming to my future...'",
    s: 'Give a 2-minute talk covering: introduction, family, studies, a memorable incident and your future aim. Record it and listen back.', sec: 120,
    tip: 'Save this recording. You will compare it with your Day 30 recording.',
    w: ['Fluent|able to speak smoothly and easily|With practice you become fluent.', 'Articulate|able to express ideas clearly|She is an articulate speaker.', 'Coherent|logical and easy to follow|Keep your answer coherent.', 'Concise|short but complete|A concise answer shows clear thinking.', 'Confident|sure about your abilities|Speak in a confident voice.'],
    q: ['Synonym of CONCISE|Brief|Lengthy|Vague|Loud', 'Her speech was ___ and easy to follow.|coherent|confused|noisy|doubtful', 'Choose the linking phrase for adding a point|Besides that|However|Therefore|Unless'],
    i: ['Tell me about yourself, but in two minutes.|Cover family, studies, hobby and aim. Do not rush.|I am Rahul from Lucknow, studying B.Sc. My father is a shopkeeper and my mother a homemaker. I enjoy cricket because it teaches teamwork. I once led my college team to a district final. I want to join the Army to serve the nation with discipline.', 'What are your strengths?|Two strengths with proof.|I am disciplined and a good listener. I follow a fixed routine, and in group work I listen first before suggesting anything.', 'Why should we select you?|Qualities and attitude, without arrogance.|I am sincere, physically active and willing to learn. I accept responsibility and work well in a team, which I believe are useful for an officer.'],
  },
  { // 8
    note: "Use like/enjoy/love + -ing: I enjoy playing cricket. Add a benefit: it keeps me fit and teaches teamwork.",
    s: 'Talk about your main hobby: how you started, how often you do it, and what it teaches you.', sec: 90,
    tip: 'Start-How often-Benefit. Give one real detail.',
    w: ['Passionate|having strong enthusiasm|He is passionate about football.', 'Pastime|an activity done for enjoyment|Reading is my favourite pastime.', 'Hone|to improve a skill over time|I hone my skills daily.', 'Versatile|able to do many things well|A versatile player can play any position.', 'Recreation|activity for enjoyment and relaxation|Sports are good recreation.'],
    q: ['I enjoy ___ cricket.|playing|to play|play|played', 'He is passionate ___ photography.|about|on|at|with', 'Synonym of HONE|Sharpen|Break|Forget|Stop'],
    i: ['What are your hobbies?|Two hobbies, one detail each.|I enjoy playing cricket and reading biographies. Cricket keeps me fit and teaches teamwork, and biographies inspire me.', 'What have you learned from your hobby?|Link it to a quality.|Cricket taught me to stay calm under pressure and trust my team. Even when we were losing, we kept playing.', 'How much time do you give to your hobby every week?|Honest numbers, and show balance.|About six hours a week, mostly on weekends. I make sure it never affects my studies.'],
  },
  { // 9
    note: "For a weakness, say the weakness and what you are doing about it. For a strength, give proof. Avoid fake weaknesses such as 'I work too hard'.",
    s: 'Speak about two strengths and one real weakness, each with an example and your improvement plan.', sec: 90,
    tip: 'Strength, proof. Strength, proof. Weakness, action.',
    w: ['Adaptable|able to adjust to new situations|Soldiers must be adaptable.', 'Impulsive|acting without thinking|I used to be impulsive, but I now pause first.', 'Perfectionist|someone who wants everything flawless|As a perfectionist I check twice.', 'Introspect|to examine your own thoughts and feelings|I introspect every night.', 'Rectify|to correct something|I try to rectify my mistakes quickly.'],
    q: ['Synonym of RECTIFY|Correct|Repeat|Ignore|Spoil', 'Antonym of IMPULSIVE|Thoughtful|Hasty|Rash|Eager', 'Choose the correct sentence|I am working on improving my weakness.|I am working to improving my weakness.|I am work on improve my weakness.|I working on improving weakness.'],
    i: ['What are your weaknesses?|One genuine weakness and one action taken.|I sometimes hesitate to speak in a large group. I have started practising short talks daily, and it is improving.', 'How do you know you are improving?|Evidence: results, feedback, habits.|My friends now say I speak more clearly, and I volunteered for a college debate last month.', 'What do your friends say about you?|Honest and balanced.|They say I am dependable and calm, but sometimes too quiet. I am working on being more expressive.'],
  },
  { // 10
    note: "Use 'who' for people: My friend who studies law. Describe how you behave with others: I share, I listen, I help.",
    s: 'Describe your best friend and your friend circle: how you met, what you do together, how you handle disagreements.', sec: 90,
    tip: 'Show your own behaviour: what you do, not only what they do.',
    w: ['Companion|a person you spend time with|He was my companion on the trek.', 'Loyal|faithful and dependable|A loyal friend never leaves you in trouble.', 'Tolerant|accepting different opinions|A tolerant person respects others.', 'Camaraderie|trust and friendship within a group|The platoon shares strong camaraderie.', 'Dispute|a disagreement or argument|We settled the dispute calmly.'],
    q: ['My friend ___ lives next door studies law.|who|which|whom|whose', 'Synonym of LOYAL|Faithful|Selfish|Proud|Shy', 'Antonym of TOLERANT|Intolerant|Patient|Kind|Calm'],
    i: ['How many friends do you have? Who is your best friend?|Quality over quantity, plus a short story.|I have a few close friends. Arjun is my best friend since school. He is honest, and he tells me when I am wrong.', 'What do you do when you disagree with a friend?|Listen, explain, compromise.|I listen first, then explain my view calmly. If needed I compromise, because friendship is more valuable than winning an argument.', 'Has any friend ever misguided you?|Show judgement and maturity.|Once a friend asked me to skip class. I refused politely and suggested we meet after class. He understood.'],
  },
  { // 11
    note: "Use an adjective for the quality and an example to prove it: 'My coach is disciplined; he reaches the ground before everyone.'",
    s: 'Describe a person you admire (a leader, teacher or soldier): who, qualities, and one incident that shows them.', sec: 90,
    tip: 'Quality + proof, twice.',
    w: ['Charismatic|having a charm that attracts people|A charismatic leader inspires others.', 'Courageous|brave|The courageous jawan saved his team.', 'Decisive|able to decide quickly and firmly|A decisive officer acts at the right time.', "Empathetic|able to understand others' feelings|An empathetic leader cares for his men.", 'Principled|having strong moral values|She is a principled officer.'],
    q: ['Synonym of COURAGEOUS|Brave|Weak|Silent|Careful', 'Antonym of DECISIVE|Hesitant|Firm|Quick|Sure', "A person who understands others' feelings is ___|empathetic|egoistic|careless|impulsive"],
    i: ['Whom do you admire most and why?|Name, two qualities, one example.|I admire Dr APJ Abdul Kalam. He stayed humble, worked hard and inspired young people to dream big. His life shows that simple beginnings can lead to great service.', 'What qualities make a good leader?|Three qualities with reasons.|A good leader is decisive, empathetic and leads by example. People follow someone who does what he asks of others.', 'Describe a teacher or coach who influenced you.|Personal and specific.|My coach taught me discipline. He reached before everyone and never accepted excuses. I now follow the same habit.'],
  },
  { // 12
    note: "Describe a place in this order: where it is, what it is known for, what you like. Useful phrases: is located in, is known for, is famous for.",
    s: 'Describe your hometown or a place you love: location, famous things, people, and why it matters to you.', sec: 90,
    tip: 'Where, famous for, what you like, one thing to improve.',
    w: ['Bustling|full of busy activity|The market was bustling with people.', 'Serene|calm and peaceful|The lake looks serene at dawn.', 'Landmark|a famous building or place|The Bara Imambara is a famous landmark.', 'Terrain|the physical features of land|The terrain here is hilly.', 'Picturesque|beautiful, like a picture|It is a picturesque village.'],
    q: ['The city ___ for its food.|is known|knows|known|is knowing', 'Synonym of SERENE|Peaceful|Noisy|Rough|Crowded', 'Antonym of BUSTLING|Deserted|Crowded|Active|Lively'],
    i: ['Tell me about your hometown.|Location, speciality, one thing you like, one problem you would fix.|Lucknow is located on the Gomti river. It is known for its Nawabi culture and kebabs. I love the warmth of its people, though traffic needs improvement.', 'What are the problems of your city and what can be done?|A problem and a practical solution.|Traffic congestion is a problem. Better public transport and lane discipline can help, and citizens must cooperate.', 'Which place you have visited impressed you?|Place, reason, lesson.|I visited Jaipur and was impressed by its forts. They showed me how well planned and strong the old defences were.'],
  },
  { // 13
    note: "Sports language: we play a game, do exercise and go for a run. Say 'I play cricket', 'I go for a run' and 'I do push-ups'. Never say 'I go for running'.",
    s: 'Talk about your fitness: what sport or exercise you do, how often, what it has given you, and your fitness goal.', sec: 90,
    tip: 'Mention numbers: days a week, distance, time.',
    w: ['Stamina|ability to keep going for long|Running builds stamina.', 'Endurance|power to bear hardship or long effort|Soldiers need endurance.', 'Agile|quick and light in movement|A football player must be agile.', 'Rigorous|strict and demanding|The training is rigorous.', 'Fitness|being physically healthy|Fitness is a daily habit.'],
    q: ['I ___ push-ups every morning.|do|make|play|go', 'I ___ for a run every day.|go|play|make|take', 'Synonym of RIGOROUS|Strict|Easy|Soft|Careless'],
    i: ['What sports do you play?|Sport, frequency, level, lesson.|I play football three times a week and represented my college. It taught me teamwork and discipline.', 'How do you keep yourself fit?|Routine and diet.|I run five kilometres, do exercises and sleep on time. I avoid junk food as far as possible.', 'Which is better, a team sport or an individual sport?|Pick a side, give reasons, respect the other.|Team sports, because they teach cooperation, which an officer needs. But individual sports build self-reliance, so both matter.'],
  },
  { // 14
    note: 'Practise the full chain: introduction, family, hobby, strength, goal. Answer each in 20 to 30 seconds.',
    s: 'Answer five questions in a row, 30 seconds each: Who are you? Tell me about your family. What is your hobby? What is your strength? What is your aim?', sec: 150,
    tip: 'No long pauses between questions. Record all five in one take.',
    w: ['Spontaneous|done naturally without planning|Be spontaneous but sincere.', 'Composed|calm and in control|He stayed composed before the board.', 'Sincere|honest and genuine|A sincere answer is always respected.', 'Elaborate|to explain in more detail|Could you elaborate on that?', 'Relevant|connected to the question|Keep your answer relevant.'],
    q: ['Meaning of ELABORATE (verb)|Explain in detail|Hide|Shorten|Forget', 'Antonym of SINCERE|Fake|Honest|Genuine|Frank', 'Choose the correct sentence|Could you elaborate on that point?|Could you elaborating on that point?|Could you elaborated that point?|Can you elaborates the point?'],
    i: ['Who are you, in 20 seconds?|Name, place, studies, aim.|I am Rahul from Lucknow, a B.Sc student. I love cricket and I aspire to become an Army officer.', 'What do you do in your free time?|A real activity with a small detail.|I read, play cricket and help my father at the shop. It keeps me balanced.', 'Why this career and not a corporate job?|Values: service, discipline, challenge.|I want a life of purpose. The forces offer service, discipline and challenge, which matter more to me than a comfortable salary.'],
  },
  { // 15
    note: "Opinion frame: Point, Reason, Example. 'I believe X, because Y. For example, Z.' Useful starters: In my view, I strongly feel, From my perspective.",
    s: "Give your opinion on 'Social media does more harm than good' in 90 seconds using Point, Reason, Example.", sec: 90,
    tip: 'Show both sides in one line, then clearly state your stand.',
    w: ['Perspective|a particular way of thinking about something|From my perspective, discipline matters most.', 'Substantial|large in amount or importance|Social media has a substantial influence.', 'Debatable|open to argument|Whether exams measure talent is debatable.', 'Viewpoint|a personal opinion|I respect your viewpoint.', 'Justify|to give reasons for something|Can you justify your opinion?'],
    q: ['In my ___, discipline is the key to success.|view|look|sight|see', 'A matter open to argument is ___|debatable|certain|final|obvious', 'Choose the correct sentence|I strongly feel that education should be free.|I strongly feeling education free.|I feel strongly that education to free.|I am strong feel education free.'],
    i: ['Is social media good or bad for youth?|Balanced: benefits, risks, your stand.|It is both. It spreads information and connects people, but excessive use wastes time and affects focus. The key is disciplined use.', 'Should sports be compulsory in schools?|Stand, reason, example.|Yes. Sports build fitness and teamwork, and they teach students how to handle both winning and losing.', 'Is competition good for students?|Both sides, then your view.|Healthy competition pushes us to improve. But too much pressure causes stress. So competition should be balanced with cooperation.'],
  },
  { // 16
    note: "Disagree with respect: 'I see your point, but...', 'I partly agree; however...'. Never say 'You are wrong.'",
    s: "Imagine a friend says 'Defence jobs are only for people who cannot get other jobs.' Respectfully disagree for 60 seconds.", sec: 60,
    tip: 'Acknowledge, disagree, give a reason, give an example.',
    w: ['Concede|to admit something is true|I concede that the point is valid.', 'Counter-argument|an opposing argument|He made a strong counter-argument.', 'Consensus|general agreement|The group reached a consensus.', 'Compromise|an agreement where both sides give a little|We found a compromise.', 'Constructive|helpful and useful|Constructive criticism helps growth.'],
    q: ['Polite way to disagree|I see your point, but I think differently.|You are wrong.|That is nonsense.|You do not know anything.', 'General agreement of a group is called ___|consensus|conflict|dispute|doubt', 'Synonym of CONSTRUCTIVE|Helpful|Harmful|Useless|Rude'],
    i: ['If a board member disagrees with your answer, what will you do?|Stay respectful, and firm if you have reasons.|I will respect his view and explain my reasoning once more. If I find I was wrong, I will accept it gracefully.', 'How do you convince a group that does not agree with you?|Listen, logic, compromise.|I listen to their concerns first, give logical reasons and suggest a middle path so that everyone feels heard.', 'Do you accept criticism?|Yes, with an example.|Yes. When my coach pointed out my weak defence, I worked on it. Criticism helps me grow.'],
  },
  { // 17
    note: "News language: announced, launched, signed, inaugurated, according to. Use 'recently' and speak with facts: what happened, where, and why it matters.",
    s: 'Pick one recent news item you know (defence, sports or economy). Explain what happened, why it matters and your opinion in 90 seconds.', sec: 90,
    tip: 'Read one newspaper article before this drill so you have a real story.',
    w: ['Initiative|a new plan or action to solve a problem|The government launched a new initiative.', 'Inaugurate|to formally open something|The minister inaugurated the bridge.', 'Bilateral|between two countries|India signed a bilateral agreement.', 'Sovereignty|a nation\'s independent authority|Defence protects sovereignty.', 'Reform|a change to improve something|Education reform is needed.'],
    q: ['The minister ___ the new bridge yesterday.|inaugurated|inaugurate|inaugurating|inaugurates', 'An agreement between two countries is ___|bilateral|multilateral|unilateral|local', 'Reform means|A change to improve|A total ban|A holiday|A mistake'],
    i: ['What is the latest news you have read?|Real news, why it matters, your view. Read daily to be ready.|Recently I read about India expanding indigenous defence production. It reduces import dependence and strengthens self-reliance. In my view it is a positive step if quality is maintained. (Use a story you read today.)', 'Which newspaper do you read and which section?|Your real habit.|I read a daily newspaper, mainly editorials and sports. Editorials help me understand different viewpoints.', 'What problem of the country worries you?|Problem and solution.|Unemployment worries me. Skill training and small industries can create jobs, and youth should be ready to learn new skills.'],
  },
  { // 18
    note: 'Speak with correct terms: regiment, battalion, squadron, fleet, sortie. Know your preferred service: its role, ranks and motto.',
    s: 'Speak about the service you prefer (Army, Navy or Air Force): its role, ranks and why it suits you.', sec: 90,
    tip: 'Two facts about the service, one reason it suits you.',
    w: ['Regiment|a permanent army unit|Every regiment has its own tradition.', 'Battalion|a large group of soldiers|A battalion has hundreds of soldiers.', 'Squadron|a unit of an air force or navy|The squadron flew at dawn.', 'Garrison|troops stationed in a place|The garrison guards the border town.', 'Valour|great courage in battle|He won an award for valour.'],
    q: ['Great courage in battle is called ___|valour|vanity|vision|value', 'A unit of an air force|Squadron|Battalion|Regiment|Platoon', 'Who is the Supreme Commander of the Armed Forces of India?|The President|The Prime Minister|The Defence Minister|The Army Chief'],
    i: ['Why do you want to join the Army, Navy or Air Force?|A reason specific to that service.|I want to join the Army because it gives direct responsibility for leading soldiers. I admire its discipline and the bond within a unit.', 'What do you know about your preferred service?|Role, structure, one fact.|The Army defends the land borders and helps civil authorities in disasters. It is organised into regiments and battalions led by commissioned officers.', 'What is the difference between the Army, Navy and Air Force?|One line each.|The Army protects the land, the Navy guards the seas and the Air Force defends the sky. All three work together for the nation.'],
  },
  { // 19
    note: 'Story frame: Past (what led to it), Present (what is happening), Future (what will happen). Use linkers: earlier, meanwhile, finally, as a result.',
    s: 'Look at any photo on your phone and tell a 90-second positive story: who is the hero, what led up to it, what he does, and the outcome.', sec: 90,
    tip: 'Hero, problem, action, result. Keep it positive and practical.',
    w: ['Meanwhile|at the same time|Meanwhile, his team arrived.', 'Subsequently|afterwards|Subsequently, they built a shelter.', 'Eventually|in the end|Eventually, the problem was solved.', 'Resolve|to find a solution|He resolved the issue calmly.', 'Outcome|result|The outcome was positive.'],
    q: ['Choose the linker that shows a result|As a result|Meanwhile|However|Earlier', 'Eventually means|In the end|At first|Never|Suddenly', 'Correct sentence|Earlier he lost, but he resolved to try again.|Earlier he loses, but he resolved to try again.|Earlier he lost, but he resolves to tried again.|Earlier he lose, but he resolved try again.'],
    i: ['Narrate a short story that shows leadership.|Hero, problem, action, result.|Ravi saw villagers stuck in floods. He gathered friends, arranged boats with the local panchayat and moved everyone to a school. Later, he started a relief fund.', 'Tell me about a time you led a group.|Situation, what you did, result.|In college I led a cleanliness drive. I divided people into teams, arranged supplies and cleaned the entire ground in two days.', 'What do you do when you see someone in trouble?|Act with judgement and safety.|I first ensure safety, then help and call the proper authorities. I do not leave until help arrives.'],
  },
  { // 20
    note: "Decision language: 'I would first..., then..., finally...'. Use conditionals: 'If I see a fire, I will raise the alarm.'",
    s: 'Situation: your friend is about to cheat in an exam. Speak for 60 seconds on exactly what you would do and say.', sec: 60,
    tip: 'First, then, finally. Be practical and calm.',
    w: ['Prompt|quick and immediate|Take prompt action in an emergency.', 'Prudent|wise and careful|It is prudent to check facts first.', 'Intervene|to step in to help or stop something|I would intervene to stop the fight.', 'Alert|to warn someone|I alerted the guard.', 'Judgement|the ability to decide wisely|Good judgement matters in a crisis.'],
    q: ['If I ___ a fire, I will raise the alarm.|see|saw|will see|seeing', 'If I were the captain, I ___ the team calm.|would keep|will keep|keep|kept', 'Synonym of PRUDENT|Wise|Foolish|Hasty|Weak'],
    i: ['You find a bag with money in a bus. What do you do?|Honesty and proper action.|I would open it only to find the owner\'s details, then hand it to the conductor or police. It is not mine to keep.', 'You see two classmates fighting. What do you do?|Intervene safely, stay calm, report if needed.|I would step in calmly, separate them and listen to both. If it is serious, I would inform the teacher.', 'If you are leading and your plan fails, what will you do?|Accept, adapt, learn.|I will accept responsibility, quickly analyse the cause and make a new plan with my team. Blame wastes time.'],
  },
  { // 21
    note: 'Lecturette frame: introduction (hook and topic), three main points, conclusion with a message. Signposts: firstly, secondly, lastly.',
    s: "Choose any topic (for example 'Importance of discipline') and speak for 2 minutes without notes: introduction, three points, conclusion.", sec: 120,
    tip: 'Open with a question or a fact, close with a message.',
    w: ['Firstly|used to start a list of points|Firstly, discipline builds character.', 'Moreover|in addition|Moreover, it saves time.', 'Consequently|as a result|Consequently, success follows.', 'Summarise|to give the main points briefly|Let me summarise my talk.', 'Conclude|to end|I conclude that discipline is vital.'],
    q: ['Which word adds a point?|Moreover|Although|Unless|Because', 'Consequently means|As a result|In spite|Before|Unlike', 'The correct closing line|To conclude, discipline is the foundation of success.|To concluding, discipline foundation success.|Concluded, discipline is foundation of success to.|To conclude discipline foundation is success.'],
    i: ["Speak for 30 seconds on 'Discipline'.|Definition, example, message.|Discipline means following rules willingly. A soldier on parade shows how discipline builds unity. In my life discipline gave me results, and I believe it is the base of success.", 'Why is time management important?|Reason and example.|Time is limited and cannot be recovered. A student who plans his day finishes tasks without stress.', 'What is your message to the youth?|One clear, positive thought.|Be disciplined, stay fit and serve your country in whatever you do.'],
  },
  { // 22
    note: "Motivation answers must be personal and credible. Avoid 'job security' or 'glamour'. Show service, challenge and leadership.",
    s: "Speak for 90 seconds on 'Why do I want to become an officer?' with a personal reason, a quality you have and a promise.", sec: 90,
    tip: 'Reason, proof, promise. Be real, not filmy.',
    w: ['Patriotism|love for one\'s country|His patriotism shines in his actions.', 'Dedication|giving full time and effort|Her dedication impressed everyone.', 'Selfless|caring more about others than yourself|Soldiers do selfless work.', 'Honour|great respect and integrity|Serving the nation is an honour.', 'Duty|a moral responsibility|He performed his duty sincerely.'],
    q: ['Antonym of SELFLESS|Selfish|Kind|Brave|Helpful', "Love for one's country|Patriotism|Prejudice|Politics|Pride", 'Choose the correct sentence|It is an honour to serve the nation.|It is a honour to serve the nation.|It is honour serve the nation.|It an honour to serving the nation.'],
    i: ['Why do you want to be an officer and not a soldier or a civilian?|Leadership and responsibility.|I want to lead from the front and take responsibility for a team. Officers plan, motivate and make decisions, which suits my nature.', 'What do you know about the life of an officer?|Honest and realistic: hardships, postings, duty.|It is full of discipline and challenge: tough postings, long separations and constant training. But it gives purpose and pride.', 'What if your family does not want you to join?|Respectful and firm.|I would explain my reason with respect. Their support is important, and I would show them my seriousness through my preparation.'],
  },
  { // 23
    note: "When a question is tough, pause, breathe and answer in a calm tone. Thinking phrases: 'Let me think for a moment', 'That is a good question'.",
    s: "Ask yourself aloud, 'Why should I not reject you?' Pause two seconds, then answer calmly for 60 seconds.", sec: 60,
    tip: 'Slow start, steady voice, polite words.',
    w: ['Composure|calm self-control|He kept his composure.', 'Poise|a calm, confident manner|She answered with poise.', 'Tactful|careful not to offend|A tactful reply avoids conflict.', 'Bluff|to pretend to know something|Do not bluff; admit if you do not know.', 'Candid|honest and direct|A candid answer builds trust.'],
    q: ['Synonym of CANDID|Frank|Secretive|Shy|Rude', 'If you do not know an answer, you should|Say politely that you do not know|Invent something|Keep silent|Change the topic', 'Choose the correct sentence|Let me think for a moment.|Let me thinking a moment.|Let me thought moment.|Let I think a moment.'],
    i: ['Why should I not reject you?|Calm, specific, polite.|Sir, I have prepared sincerely, I accept feedback, and I am committed to serve. I believe I can improve and justify your trust.', 'You gave a wrong answer earlier. Why?|Accept the mistake gracefully.|Sir, I apologise; I misunderstood the question. The correct answer is... Thank you for the chance.', 'What if you are asked something you do not know?|Honest and willing to learn.|Sir, I am not aware of it right now, but I will learn about it. I would rather be honest than guess.'],
  },
  { // 24
    note: 'STAR method: Situation, Task, Action, Result. One example in four sentences keeps your answer clear and honest.',
    s: 'Give one STAR example of teamwork or leadership from your life: Situation, Task, Action and Result in 90 seconds.', sec: 90,
    tip: 'Four sentences, one for each letter.',
    w: ['Collaborate|to work together|We collaborated on the project.', 'Delegate|to give tasks to others|A leader delegates wisely.', 'Motivate|to inspire someone to act|He motivated the team before the match.', 'Accountable|responsible for results|Leaders are accountable for failures.', 'Mentor|a trusted guide|My coach is my mentor.'],
    q: ['To delegate means|To give work to others|To do all alone|To refuse work|To delay work', 'Synonym of COLLABORATE|Cooperate|Compete|Quarrel|Leave', 'In the STAR method, the A stands for|Action|Aim|Attitude|Answer'],
    i: ['Tell me about a time you worked in a team.|STAR: Situation, Task, Action, Result.|In our college fest I was in the decoration team. We were short of time, so I divided tasks by strength. We finished early, and it received praise.', 'How do you handle a lazy team member?|Talk privately, understand, support.|I would talk to him privately to understand his problem, motivate him and give him a suitable task. If needed, I would inform the leader.', 'Would you prefer to lead or to follow?|Both, depending on context.|Both are important. I follow when someone is more experienced, and I lead when the group needs direction.'],
  },
  { // 25
    note: 'Talk about failure with growth: what happened, what you learned, what changed. Never blame others.',
    s: 'Speak about a failure in your life and how you recovered, in 90 seconds, in the past tense.', sec: 90,
    tip: 'Failure, feeling, lesson, change.',
    w: ['Setback|a problem that delays progress|The injury was a setback.', 'Persevere|to continue despite difficulty|I persevered and passed.', 'Reflect|to think carefully about something|I reflect after each mistake.', 'Tenacity|determination to hold on|His tenacity won the match.', 'Rebound|to recover quickly|The team rebounded after defeat.'],
    q: ['Synonym of PERSEVERE|Persist|Quit|Rest|Escape', 'After a failure, a good officer should|Learn and try again|Blame others|Give up|Hide it', 'Choose the correct sentence|She failed, but she did not give up.|She failed, but she do not give up.|She fail but did not give up.|She failed but she does not gave up.'],
    i: ['Tell me about a time you failed.|An honest failure and the learning.|I failed my first board exam attempt because I did not plan my time. I created a timetable, practised mock tests and passed the next time.', 'How do you react to defeat?|Accept, analyse, act.|I feel disappointed for a while, then I analyse my mistakes and plan improvement. Defeat teaches more than victory.', 'What is your biggest mistake?|Real, not dramatic, with a lesson.|Once I trusted a friend\'s notes without checking, and I wrote wrong answers. Now I verify everything.'],
  },
  { // 26
    note: 'Speak slowly, stress key words and pause at commas. Target 110 to 140 words per minute. Drop fillers (uh, um, you know): a silent pause sounds more confident.',
    s: 'Read aloud a newspaper editorial paragraph for 2 minutes, slowly, stressing key words and pausing at punctuation. Record it and compare.', sec: 120,
    tip: 'Listen back for fillers and for sentences that rushed.',
    w: ['Enunciate|to pronounce clearly|Enunciate each word.', 'Pace|speed of speaking|Keep a steady pace.', 'Intonation|the rise and fall of your voice|Good intonation makes speech lively.', 'Pause|a short stop in speaking|A pause gives you time to think.', 'Volume|loudness|Adjust your volume for the room.'],
    q: ['Which is best for confident speech?|A silent pause|Saying um often|Speaking very fast|Whispering', 'Enunciate means|Pronounce clearly|Hide|Interrupt|Shout', 'A good speaking speed is about|110 to 140 words per minute|250 words per minute|40 words per minute|300 words per minute'],
    i: ['Introduce yourself again, speaking slowly and clearly.|Slow, clear, short sentences.|I am Rahul Verma from Lucknow. I am a science graduate. I love cricket, and I want to serve in the Army.', 'What is the biggest challenge in speaking English for you?|Honest, with a plan.|Fear of mistakes. I now practise daily and focus on clear communication rather than perfect grammar.', 'How do you speak confidently with seniors?|Posture, voice, respect.|I keep a straight posture, speak clearly and respectfully, and listen carefully before answering.'],
  },
  { // 27
    note: 'Sit straight, look at the interviewer, keep your hands still and smile gently. Start with a steady voice: the first sentence sets the tone.',
    s: "Speak 60 seconds on 'The most important quality of an officer' standing in front of a mirror, with steady eye contact and still hands.", sec: 60,
    tip: 'Look at your own eyes in the mirror for the whole minute.',
    w: ['Posture|the way you hold your body|Good posture shows confidence.', 'Gesture|a body movement that expresses meaning|Use small, natural gestures.', 'Assertive|confident and direct, not rude|Be assertive, not aggressive.', 'Rapport|a friendly understanding|Build rapport with a smile.', 'Demeanour|outward behaviour|His calm demeanour impressed the board.'],
    q: ['Assertive means|Confident but respectful|Rude|Shy|Aggressive', 'Synonym of DEMEANOUR|Behaviour|Dress|Voice|Age', 'During an interview you should|Look at the interviewer|Look at the floor|Look at the ceiling|Look at your hands'],
    i: ['Why do you look nervous?|Honest and calm.|Sir, a little nervousness is natural before such an important moment, but I am ready and will give my best.', 'What is the most important quality of an officer?|One quality, reason, example.|Integrity. Without honesty, troops cannot trust their leader, and trust wins battles.', 'What do you do to stay calm in stressful moments?|Techniques: breathing, planning.|I take a deep breath, think about what is in my control and act step by step.'],
  },
  { // 28
    note: 'Rapid-fire answers are one or two sentences. Be direct and truthful, and do not ramble. Speed comes from preparation.',
    s: 'Set a 5-minute timer. Ask yourself 10 quick questions (name, aim, hobby, strength, weakness, family, hometown, role model, favourite subject, why defence) and answer each in 20 seconds.', sec: 300,
    tip: 'No long thinking. One clear sentence, then stop.',
    w: ['Brevity|shortness of expression|Brevity shows clarity.', 'Instinct|a natural reaction|Trust your instinct.', 'Straightforward|honest and direct|Give straightforward answers.', 'Precise|exact and clear|Be precise with numbers.', 'Swift|very quick|A swift reply shows readiness.'],
    q: ['Synonym of PRECISE|Exact|Vague|Slow|Rough', 'Brevity means|Shortness|Length|Anger|Delay', 'Antonym of SWIFT|Slow|Quick|Fast|Speedy'],
    i: ['What is your full name and what does it mean to you?|Simple and true.|Sir, my name is Rahul Verma. Rahul is a common Indian name. I am proud of it because my parents chose it with love.', 'Your favourite book or film, and why?|Real, linked to a value.|My favourite book is Wings of Fire. It shows how hard work and humility can turn dreams into reality.', 'Your favourite game and favourite player?|Name and a quality.|Cricket, and I like Virat Kohli for his fitness and fighting spirit.'],
  },
  { // 29
    note: 'Complete mock: 10 questions, no pause. Record the whole interview and listen back, noting fillers, long pauses and grammar mistakes.',
    s: 'Record yourself answering all 10, about 35 seconds each: 1 Tell me about yourself. 2 Your family? 3 Why the defence forces? 4 Strength and weakness? 5 A failure? 6 A leadership example? 7 Your opinion on a current issue? 8 Your role model? 9 A situation: you see a road accident, what do you do? 10 Why should we select you? Then list three things to improve.', sec: 360,
    tip: 'Play it back once at normal speed. Write down three fixes, not ten.',
    w: ['Evaluate|to judge the quality of something|Evaluate your recording honestly.', 'Fluency|smooth, easy speaking|Fluency grows with daily practice.', 'Feedback|comments that help you improve|Ask a friend for feedback.', 'Refine|to improve by small changes|Refine your answers every week.', 'Milestone|an important stage|Today is a milestone.'],
    q: ['Synonym of REFINE|Improve|Spoil|Waste|Ignore', 'Feedback means|Comments to improve|A reward|A fine|A holiday', 'Choose the correct sentence|I have improved my fluency a lot.|I have improve my fluency a lot.|I improved fluently a lot have.|I has improved my fluency lot.'],
    i: ['Give a one-minute final answer: why should we select you?|Qualities, examples, humility.|Sir, I am disciplined, physically fit and a team player. I have learned from my failures, and I am committed to serve. I will keep learning and give my best.', 'What have you learned from this course so far?|Honest self-reflection.|I learned to organise my thoughts, speak in short, clear sentences and stay calm. Most importantly, I learned that fluency comes from daily practice.', 'If you were an interviewer, which question would you ask?|Shows insight.|I would ask, tell me about a time you faced a difficulty and how you handled it. It shows character better than a rehearsed answer.'],
  },
  { // 30
    note: 'Assess yourself honestly on five points: clarity, vocabulary, grammar, voice and confidence. Keep practising after the course: 15 minutes daily.',
    s: 'Deliver your best 3-minute talk: introduction, family, education, hobby, strengths, aim and why defence. Record it and compare it with your Day 7 recording.', sec: 180,
    tip: 'Listen to Day 7 first, then your new recording. Notice the difference.',
    w: ['Accomplish|to succeed in doing|You accomplished a month of practice.', 'Sustain|to keep going|Sustain the habit daily.', 'Eloquent|fluent and persuasive|An eloquent speaker holds attention.', 'Poised|calm and confident|He appeared poised and ready.', 'Triumph|great success|Your triumph is consistent effort.'],
    q: ['Synonym of ELOQUENT|Fluent|Silent|Shy|Rough', 'Antonym of SUSTAIN|Stop|Keep|Continue|Maintain', 'Choose the correct sentence|I have completed the course successfully.|I have complete the course successful.|I completed course success.|I am completing the course successfully done.'],
    i: ['Tell me about yourself in 90 seconds (final version).|Complete, natural and confident.|I am Rahul Verma from Lucknow, a science graduate. I come from a hard-working family. I love cricket, which taught me teamwork. I have learned from failures, and I aspire to serve as an Army officer with discipline and honesty.', 'What is your plan to keep improving?|A daily habit.|I will practise 15 minutes daily: read a newspaper aloud, learn five words and record one answer every week.', 'Where will you use this English training?|Interview, group tasks, lecturette, and later as an officer.|In the interview and group tasks, and later in leading and briefing my team clearly.'],
  },
];

// ---- builder ----
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export interface EnglishDay {
  day: number;
  note: string;
  speak: { prompt: string; seconds: number; tip: string };
  words: { word: string; meaning: string; example: string }[];
  quiz: { question: string; options: string[]; answer: number; }[];
  interview: { question: string; tip: string; model: string }[];
}

export function englishDay(n: number): EnglishDay | null {
  const d = DAYS[n - 1];
  if (!d) return null;
  const r = rng(n * 101);
  return {
    day: n,
    note: d.note,
    speak: { prompt: d.s, seconds: d.sec, tip: d.tip },
    words: d.w.map((x) => {
      const [word, meaning, example] = x.split('|');
      return { word, meaning, example };
    }),
    quiz: d.q.map((x) => {
      const [question, correct, ...wrong] = x.split('|');
      const options = [correct, ...wrong];
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      return { question, options, answer: options.indexOf(correct) };
    }),
    interview: d.i.map((x) => {
      const [question, tip, model] = x.split('|');
      return { question, tip, model };
    }),
  };
}
