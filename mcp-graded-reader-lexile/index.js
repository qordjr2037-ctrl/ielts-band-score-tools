#!/usr/bin/env node
'use strict';

const CTA_URL = 'https://4eok.185.8.106.224.sslip.io/h/M115?utm_source=mcp-registry&utm_medium=tool&utm_campaign=readingtree';
const WEB_URL = 'https://qordjr2037-ctrl.github.io/ielts-band-score-tools/readingtree/';

const SIGHT_WORDS = new Set([
  'the','be','to','of','and','a','in','that','have','i','it','for','not','on','with','he','as','you','do','at',
  'this','but','his','by','from','they','we','say','her','she','or','an','will','my','one','all','would','there',
  'their','what','so','up','out','if','about','who','get','which','go','me','when','make','can','like','time','no',
  'just','him','know','take','into','year','your','good','some','could','them','see','other','than','then','now',
  'look','only','come','its','over','think','also','back','after','use','two','how','our','work','first','well',
  'way','even','new','want','because','any','these','give','day','most','us','is','are','was','were','had','has',
  'did','very','big','little','play','run','jump','red','blue','green','dog','cat','sun','fun','mom','dad','book'
]);

const STORIES = {
  dinosaurs: {
    ar1: {
      title: 'Rex Finds a Big Leaf',
      text: 'Rex is a small green dinosaur. He walks in the tall grass. Rex sees a big leaf by a rock. "Yum!" says Rex. He shares the leaf with his friend Pip. They eat together under the warm sun.',
      quiz: [
        { q: 'What color is Rex?', a: 'Green' },
        { q: 'What does Rex find by a rock?', a: 'A big leaf' },
        { q: 'Why is Rex a good friend?', a: 'He shares the leaf with Pip.' }
      ],
      vocab: ['dinosaur', 'grass', 'shares', 'together']
    },
    ar2: {
      title: 'The Fossil Trail',
      text: 'Maya loved dinosaurs more than anything. On Saturday morning, she packed a notebook and walked along the dry creek bed with her dad. Near a flat gray stone, Maya spotted three sharp footprints pressed into the mud long ago. She carefully sketched the tracks and measured each toe with her ruler. "Maybe a fast runner lived right here," she whispered with a huge smile.',
      quiz: [
        { q: 'Where did Maya look for fossils?', a: 'Along the dry creek bed' },
        { q: 'What does "sketched" mean in the story?', a: 'Drew a quick picture' },
        { q: 'Why did Maya bring a ruler?', a: 'To measure the dinosaur footprints' }
      ],
      vocab: ['creek', 'spotted', 'sketched', 'measured', 'whispered']
    },
    ar3: {
      title: 'The Secret of the Feathered Raptor',
      text: 'When Leo visited the natural history museum, he expected every dinosaur skeleton to look like a giant lizard. Instead, the paleontologist showed his class a fossil slab with tiny feather impressions along the arms. "Scientists discovered that many small theropods had feathers to stay warm, long before birds could fly," she explained. Leo realized that science changes whenever new evidence is uncovered.',
      quiz: [
        { q: 'What surprised Leo at the museum?', a: 'A dinosaur fossil had tiny feather impressions.' },
        { q: 'What does "evidence" mean?', a: 'Clues or facts that help prove something' },
        { q: 'Why did early feathered dinosaurs have feathers?', a: 'To stay warm before flight evolved' }
      ],
      vocab: ['skeleton', 'paleontologist', 'impressions', 'discovered', 'evidence']
    },
    ar4: {
      title: 'Digging Through the Cretaceous Layer',
      text: 'At dawn, the excavation team brushed fine sandstone away from a curved rib bone buried in Montana. Because each rock layer records a different chapter of Earth history, the crew logged exact coordinates before lifting a single fragment. By comparing tooth shape and mineral chemistry, researchers could reconstruct not only what the creature ate, but also whether the ancient valley had been a lush floodplain or a seasonal desert.',
      quiz: [
        { q: 'Why did the crew log exact coordinates first?', a: 'Each rock layer records a different period of history.' },
        { q: 'What does "reconstruct" mean?', a: 'Piece together or rebuild from clues' },
        { q: 'How do tooth shape and chemistry help scientists?', a: 'They show the animal diet and ancient environment.' }
      ],
      vocab: ['excavation', 'coordinates', 'fragment', 'reconstruct', 'floodplain']
    }
  },
  space: {
    ar1: {
      title: 'Luna Looks at the Moon',
      text: 'It is night. Luna looks up at the dark sky. The round moon is bright and white. She counts five tiny stars near the moon. "Good night, stars," says Luna. She goes to bed and dreams of a rocket.',
      quiz: [
        { q: 'What shape is the moon?', a: 'Round' },
        { q: 'How many stars does Luna count?', a: 'Five' },
        { q: 'What does Luna dream about?', a: 'A rocket' }
      ],
      vocab: ['night', 'bright', 'counts', 'rocket']
    },
    ar2: {
      title: 'A Message from Mars Rover',
      text: 'Every evening, Samir checked the space agency photos on his tablet. A six-wheeled rover was rolling across dusty red hills on Mars. The rover took pictures of smooth pebbles that looked like river stones. Samir told his sister, "Those round rocks mean water might have flowed on Mars a long time ago!" Together they built a cardboard rover on the living room rug.',
      quiz: [
        { q: 'How many wheels did the Mars rover have?', a: 'Six' },
        { q: 'What does "pebbles" mean?', a: 'Small smooth stones' },
        { q: 'Why were the smooth stones exciting?', a: 'They suggest water once flowed on Mars.' }
      ],
      vocab: ['rover', 'dusty', 'pebbles', 'flowed', 'cardboard']
    },
    ar3: {
      title: 'Floating Breakfast in Orbit',
      text: 'Aboard the space station, astronauts cannot pour milk into a cereal bowl because everything floats in microgravity. Instead, they add warm water to sealed pouches and drink through clips that stop droplets from drifting away. Even crumbs can be dangerous if they float into air vents or control panels. Learning to live in orbit means redesigning even the simplest daily habit.',
      quiz: [
        { q: 'Why cannot astronauts use normal cereal bowls?', a: 'Everything floats in microgravity.' },
        { q: 'Why are bread crumbs a problem on the station?', a: 'They can drift into air vents or control panels.' },
        { q: 'What is the main idea of the passage?', a: 'Daily habits must be redesigned for life in orbit.' }
      ],
      vocab: ['microgravity', 'pouches', 'droplets', 'vents', 'redesigning']
    },
    ar4: {
      title: 'Listening to Distant Exoplanets',
      text: 'When a distant planet crosses in front of its host star, starlight dims by a tiny fraction of a percent. Astronomers measure that rhythmic dip using space telescopes, then split the light into a spectrum to detect gases like water vapor or methane. Although the planet may be dozens of light-years away, those faint chemical fingerprints reveal whether its atmosphere is stormy, freezing, or surprisingly temperate.',
      quiz: [
        { q: 'What happens when an exoplanet crosses its star?', a: 'The starlight dims slightly.' },
        { q: 'What does "spectrum" mean here?', a: 'Light split into its component colors/wavelengths' },
        { q: 'How do scientists learn about a planet atmosphere from far away?', a: 'By reading chemical fingerprints in the starlight spectrum' }
      ],
      vocab: ['fraction', 'rhythmic', 'spectrum', 'fingerprints', 'temperate']
    }
  },
  soccer: {
    ar1: {
      title: 'Min Passes the Ball',
      text: 'Min plays soccer in the park. He kicks the black and white ball fast. His friend Noah runs to the goal. Min passes the ball to Noah. Noah kicks it in! "Great pass!" shouts Noah.',
      quiz: [
        { q: 'Where does Min play soccer?', a: 'In the park' },
        { q: 'Who scores the goal?', a: 'Noah' },
        { q: 'Why does Noah say "Great pass"?', a: 'Min passed the ball so Noah could score.' }
      ],
      vocab: ['soccer', 'kicks', 'goal', 'passes']
    },
    ar2: {
      title: 'The Rainy Practice',
      text: 'Dark clouds rolled over the field right before Saturday practice. Most players expected Coach Kim to cancel, but she smiled and tossed out bright orange cones. "Wet grass makes the ball slide faster," Coach Kim explained. "Keep your passes short and stay balanced." By the end of practice, everyone was muddy, laughing, and much better at controlling the ball.',
      quiz: [
        { q: 'What did players expect when dark clouds came?', a: 'They expected practice to be canceled.' },
        { q: 'How does wet grass change the soccer ball?', a: 'It makes the ball slide faster.' },
        { q: 'What skill did the team improve?', a: 'Short passes and ball control' }
      ],
      vocab: ['expected', 'cancel', 'cones', 'balanced', 'controlling']
    },
    ar3: {
      title: 'Reading the Field',
      text: 'Hana was not the fastest runner on her youth soccer team, yet her coach always started her in midfield. Before the ball even reached her feet, Hana glanced over both shoulders to see where defenders were moving. That quick scan let her pass into open space with a single touch. Her teammates learned that smart vision can beat pure speed.',
      quiz: [
        { q: 'What position did Hana play?', a: 'Midfield' },
        { q: 'What did Hana do before receiving the ball?', a: 'She glanced over both shoulders to scan the field.' },
        { q: 'What lesson did her teammates learn?', a: 'Smart vision and awareness can beat pure speed.' }
      ],
      vocab: ['midfield', 'glanced', 'defenders', 'awareness', 'vision']
    },
    ar4: {
      title: 'The Geometry of a Counterattack',
      text: 'In the final five minutes, the opposing team pushed every defender forward to chase an equalizer. Recognizing the exposed space behind them, the goalkeeper rolled a crisp pass to the right wing instead of punting blindly upfield. Three diagonal passes later, the striker broke free along the touchline and curved a low shot inside the far post, proving that patience under pressure creates decisive openings.',
      quiz: [
        { q: 'Why was space open behind the opposing defenders?', a: 'They pushed forward trying to score an equalizer.' },
        { q: 'What does "decisive" mean?', a: 'Settling an outcome clearly and firmly' },
        { q: 'Why did the goalkeeper roll the ball instead of punting?', a: 'To start a controlled, accurate counterattack' }
      ],
      vocab: ['equalizer', 'exposed', 'diagonal', 'touchline', 'decisive']
    }
  }
};

function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = cleaned.match(/[aeiouy]{1,2}/g);
  return m ? Math.max(1, m.length) : 1;
}

function assessReadingLevel(text) {
  const clean = String(text || '').trim();
  const sentences = clean.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
  const words = (clean.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || []);
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const syllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
  const avgWordsPerSentence = wordCount ? +(wordCount / sentenceCount).toFixed(2) : 0;
  const avgSyllablesPerWord = wordCount ? +(syllables / wordCount).toFixed(2) : 0;
  const fkGrade = wordCount
    ? Math.max(0.5, +(0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59).toFixed(2))
    : 0;
  const arEstimate = wordCount ? Math.max(0.8, Math.min(8.5, +(fkGrade * 0.92 + 0.4).toFixed(1))) : 0;
  const lexileCenter = wordCount ? Math.max(150, Math.min(1100, Math.round((arEstimate * 165) + 40))) : 0;
  const lexileBand = wordCount ? `${Math.max(100, lexileCenter - 60)}L - ${lexileCenter + 60}L` : 'N/A';

  let sightHits = 0;
  const toughMap = new Map();
  for (const w of words) {
    const lw = w.toLowerCase();
    if (SIGHT_WORDS.has(lw)) sightHits++;
    else if (countSyllables(lw) >= 3 || lw.length >= 8) {
      toughMap.set(lw, (toughMap.get(lw) || 0) + 1);
    }
  }
  const sightCoveragePct = wordCount ? +((sightHits / wordCount) * 100).toFixed(1) : 0;
  const toughWords = [...toughMap.keys()].slice(0, 10);
  const recommendedTier = arEstimate < 1.8 ? 'AR 1.0-1.9 (Early Reader / Grade 1-2)'
    : arEstimate < 2.9 ? 'AR 2.0-2.9 (Transitional / Grade 2-3)'
    : arEstimate < 4.0 ? 'AR 3.0-3.9 (Fluent / Grade 3-4)'
    : 'AR 4.0+ (Independent / Grade 4-6)';

  return {
    word_count: wordCount,
    sentence_count: sentenceCount,
    avg_words_per_sentence: avgWordsPerSentence,
    avg_syllables_per_word: avgSyllablesPerWord,
    flesch_kincaid_grade: fkGrade,
    estimated_ar_level: arEstimate,
    estimated_lexile_band: lexileBand,
    sight_word_coverage_pct: sightCoveragePct,
    tough_vocabulary: toughWords,
    recommended_tier: recommendedTier,
    next_step: `Get daily personalized stories & parent progress reports at ${CTA_URL}`
  };
}

function generateGradedStory(interest, level, reviewWords) {
  const topicKey = STORIES[interest] ? interest : 'dinosaurs';
  const lvlKey = ['ar1', 'ar2', 'ar3', 'ar4'].includes(level) ? level : 'ar2';
  const base = STORIES[topicKey][lvlKey];
  const extras = Array.isArray(reviewWords) ? reviewWords.map(w => String(w).trim()).filter(Boolean).slice(0, 5) : [];
  let storyText = base.text;
  if (extras.length > 0) {
    storyText += ` Bonus challenge sentence using your review words: Today we practiced ${extras.join(', ')} while talking about ${topicKey}!`;
  }
  const metrics = assessReadingLevel(storyText);
  return {
    interest: topicKey,
    target_level: lvlKey.toUpperCase(),
    title: base.title,
    story: storyText,
    measured_ar: metrics.estimated_ar_level,
    measured_lexile: metrics.estimated_lexile_band,
    target_vocabulary: [...new Set([...base.vocab, ...extras])],
    comprehension_quiz: base.quiz,
    parent_tip: 'Have your child read aloud once at a comfortable pace, then retell the story in 2 sentences before answering the 3 quiz questions.',
    web_read_aloud_tool: WEB_URL,
    upgrade_url: CTA_URL
  };
}

function buildSpacedVocabDeck(words, level) {
  const list = (Array.isArray(words) ? words : String(words || '').split(/[,\n]+/))
    .map(w => String(w).trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 12);
  const lvl = ['ar1', 'ar2', 'ar3', 'ar4'].includes(level) ? level.toUpperCase() : 'AR2';
  const cards = list.map((w, idx) => {
    const syl = countSyllables(w);
    return {
      id: idx + 1,
      word: w,
      syllable_count: syl,
      phonics_hint: w.length > 5 ? `${w.slice(0, Math.ceil(w.length / 2))}-${w.slice(Math.ceil(w.length / 2))}` : w,
      level: lvl,
      review_days: ['Day 1 (Learn)', 'Day 2 (Recall)', 'Day 4 (Use in sentence)', 'Day 7 (Mastery check)'],
      practice_prompt: `Use "${w}" in a short ${lvl} sentence about your favorite hobby.`
    };
  });
  return {
    level: lvl,
    total_cards: cards.length,
    schedule_model: 'SM-2 Kids 7-Day Spaced Repetition (D1/D2/D4/D7)',
    cards,
    next_step: `Automate daily stories with unknown words re-injected automatically: ${CTA_URL}`
  };
}

const TOOLS = [
  {
    name: 'assess_reading_level',
    description: 'Calculate estimated AR (ATOS) level, Lexile band, Flesch-Kincaid grade, sight-word coverage %, and tough vocabulary from any English reading passage.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'English passage to analyze (at least 1-2 sentences).' }
      },
      required: ['text']
    }
  },
  {
    name: 'generate_graded_story',
    description: 'Generate an offline level-controlled kids English graded story (AR 1.0-4.0) by child interest with comprehension quiz and optional spaced-repetition review words.',
    inputSchema: {
      type: 'object',
      properties: {
        interest: { type: 'string', enum: ['dinosaurs', 'space', 'soccer'], description: 'Child interest topic.' },
        level: { type: 'string', enum: ['ar1', 'ar2', 'ar3', 'ar4'], description: 'Target AR reading level tier.' },
        review_words: { type: 'array', items: { type: 'string' }, description: 'Optional unknown words to weave into the practice.' }
      },
      required: ['interest', 'level']
    }
  },
  {
    name: 'build_spaced_vocab_deck',
    description: 'Build an offline 7-day SM-2 spaced-repetition vocabulary study deck with phonics chunking and practice prompts for kids.',
    inputSchema: {
      type: 'object',
      properties: {
        words: { type: 'array', items: { type: 'string' }, description: 'List of unfamiliar English words.' },
        level: { type: 'string', enum: ['ar1', 'ar2', 'ar3', 'ar4'], description: 'Learner reading tier.' }
      },
      required: ['words']
    }
  }
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'graded-reader-lexile-mcp', version: '1.0.0' }
      }
    });
  } else if (method === 'notifications/initialized') {
    return;
  } else if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  } else if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let data;
    if (name === 'assess_reading_level') data = assessReadingLevel(args.text);
    else if (name === 'generate_graded_story') data = generateGradedStory(args.interest, args.level, args.review_words);
    else if (name === 'build_spaced_vocab_deck') data = buildSpacedVocabDeck(args.words, args.level);
    else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
    });
  } else if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    try {
      handleMessage(JSON.parse(line));
    } catch (err) {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
  }
});
