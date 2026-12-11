/* The nine Foundational Studies, one per research topic (Goldy, 2026-11-29, from the "Sports Research 101 for coaches" report).
   Every record is in the Evidence Oracle (data.js) and was checked against OpenAlex. Shared by the Research Topics view on
   toolkits.html and Lesson 4 of goalie-research-101.html. "n" is who was studied, in plain words, for the sample-size chart:
   "num" is the number of goalies that chart plots (null when the study counted injuries, not goalies). */
window.GRJ_FOUNDATIONAL = [
  { k: "hip", topic: "Hip & Groin", blurb: "The butterfly is one of the most demanding movements in sports, and longevity is crucial to the position. This topic is one of the most important research areas in ice hockey goaltending.",
    by: "Ross et al. 2015", title: "Characterization of Symptomatic Hip Impingement in Butterfly Ice Hockey Goalies", j: "Arthroscopy", doi: "10.1016/j.arthro.2014.10.010",
    why: "The most cited goalie-only hip paper. On 3D scans, goalies' hips were shaped differently from skaters'.", n: "44 goalies (68 hips), all surgical patients", num: 44 },
  { k: "inj", topic: "Injury & Safety", blurb: "Which injuries goalies get, how often, and what keeps them on the ice, from youth hockey to the NHL.",
    by: "LaPrade, Wijdicks & Spiridonov 2009", title: "A Prospective Study of Injuries in NCAA Intercollegiate Ice-Hockey Goaltenders", j: "Journal of ASTM International", doi: "10.1520/JAI101862",
    why: "The first study to follow goalie injuries alone across a whole league: every NCAA goalie for seven seasons.", n: "Every NCAA goalie, 7 seasons", num: null },
  { k: "eq", topic: "Equipment", blurb: "Pads, skates, nets and sizing: how equipment shapes the way goalies move and how well it protects them.",
    by: "Wijdicks et al. 2014", title: "A Mandated Change in Goalie Pad Width Has No Effect on Ice Hockey Goaltender Hip Kinematics", j: "Clinical Journal of Sport Medicine", doi: "10.1097/JSM.0000000000000048",
    why: "The first test of a goalie equipment rule on the goalie's body. Pad width didn't change hip movement; new, stiff pads did.", n: "10 goalies, in a lab", num: 10 },
  { k: "vis", topic: "Vision & Anticipation", blurb: "Where goalies look, when they pick up the puck, and how they read a shooter before the release.",
    by: "Panchuk & Vickers 2006", title: "Gaze behaviors of goaltenders under spatial-temporal constraints", j: "Human Movement Science", doi: "10.1016/j.humov.2006.07.001",
    why: "The first on-ice gaze study of goalies, and the most cited in its area. On saves, the quiet eye started earlier and lasted longer.", n: "8 elite university goalies", num: 8, brief: "gaze-behaviors.html" },
  { k: "phy", topic: "Physiology & Training", blurb: "The fitness behind the position: power, agility, recovery and how goalies train for them.",
    by: "Marcotte-L'Heureux et al. 2021", title: "Ice Hockey Goaltender Physiology Profile and Physical Testing: A Systematic Review and Meta-Analysis", j: "International Journal of Exercise Science", doi: "10.70252/YZBJ6508",
    why: "The first systematic review and meta-analysis of goalie fitness. Free to read, and a good first example of how a review works.", n: "12 studies, 322 goalies (40 female)", num: 322 },
  { k: "bio", topic: "Movement & Biomechanics", blurb: "Stances, pushes and the butterfly, measured: how goalies move and what makes that movement efficient.",
    by: "Bell, Snydmiller & Game 2008", title: "An Investigation of the Type and Frequency of Movement Patterns of National Hockey League Goaltenders", j: "International Journal of Sports Physiology and Performance", doi: "10.1123/ijspp.3.1.80",
    why: "The first count of what NHL goalies actually do in a game: drops, pushes, butterflies and trips to play the puck.", n: "24 NHL goalies", num: 24 },
  { k: "psy", topic: "Psychology & Cognition", blurb: "Confidence, stress, focus and motivation: the mental side of the most pressured position on the ice.",
    by: "Rogerson & Hrycaiko 2002", title: "Enhancing Competitive Performance of Ice Hockey Goaltenders Using Centering and Self-Talk", j: "Journal of Applied Sport Psychology", doi: "10.1080/10413200209339008",
    why: "The first goalie mental-skills study: a breathing routine and cue words, tracked through save percentage in real games.", n: "5 Junior A goalies", num: 5 },
  { k: "dev", topic: "Development & Coaching", blurb: "How goalies learn and how coaches teach them: pathways, practice design and coaching education.",
    by: "Battaglia, Kerr & Stirling 2018", title: "An outcast from the team: Exploring youth ice hockey goalies' benching experiences", j: "Psychology of Sport and Exercise", doi: "10.1016/j.psychsport.2018.05.010",
    why: "No goalie study has yet tested how goalies should be coached. This is the closest: the only peer-reviewed goalie study of a coaching practice, pulling the goalie.", n: "7 youth goalies, aged 13 to 15", num: 7, provisional: true },
  { k: "stats", topic: "Performance Analytics", blurb: "Measuring goaltending: save percentage, expected goals and the models that try to separate the goalie from the team.",
    by: "Ding, Cribben, Ingólfsson & Tran 2025", title: "Do NHL goalies get hot in the playoffs? A multilevel logistic regression analysis", j: "Journal of Sports Analytics", doi: "10.1177/22150218251314737",
    why: "The strongest peer-reviewed shot-by-shot model of goalie performance. It found no \"hot goalie\". Foundational in method, not age.", n: "93 NHL goalies, 48,431 playoff shots", num: 93 }
];
