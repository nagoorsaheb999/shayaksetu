import type {
  AnalysisOutput,
  EmergencyCategory,
  ResourceTag,
  UrgencyLevel,
} from "@/lib/validation/schemas";

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

const CRITICAL_KEYWORDS = [
  "trapped",
  "stuck",
  "drowning",
  "unconscious",
  "not breathing",
  "stopped breathing",
  "severe bleeding",
  "heavy bleeding",
  "fire",
  "burning",
  "explosion",
  "blast",
  "electrocuted",
  "cardiac",
  "heart attack",
  "stroke",
  "suicide",
  "child",
  "children",
  "kid",
  "kids",
  "baby",
  "infant",
  "फंसे",
  "फंसा",
  "फंसी",
  "डूब",
  "बेहोश",
  "सांस नहीं",
  "आग",
  "जल रहा",
  "जल रही",
  "जल गया",
  "बच्चे",
  "बच्चा",
  "बच्ची",
  "खून बह",
  "bachao",
  "bachaao",
  "doob",
  "behosh",
  "aag",
  "fanse",
  "phas",
  "saans",
  "bacche",
  "bachhe",
  "చిక్కుకున్నారు",
  "మునిగి",
  "స్పృహ",
  "మంటలు",
  "పిల్లలు",
  "కాపాడండి",
  "పడిపోయాడు",
  "లేవట్లేదు",
  "రక్తం",
  "levatledu",
  "raktham",
  "padipoyadu",
  "spruha",
  "munigi",
  "mantalu",
];

const HIGH_KEYWORDS = [
  "bleeding",
  "injured",
  "injury",
  "accident",
  "collision",
  "crash",
  "smashed",
  "wreck",
  "hit by",
  "ambulance",
  "hospital",
  "hurt",
  "blood",
  "flood",
  "water rising",
  "rising water",
  "water level",
  "roads blocked",
  "road blocked",
  "missing",
  "assault",
  "attack",
  "threat",
  "violence",
  "घायल",
  "चोट",
  "दुर्घटना",
  "टक्कर",
  "बाढ़",
  "पानी बढ़",
  "खून",
  "लापता",
  "हमला",
  "खतरा",
  "ghayal",
  "chot",
  "badh",
  "pani bhar",
  "khoon",
  "lapata",
  "ప్రమాదం",
  "రక్తం",
  "గాయం",
  "వరద",
  "తప్పిపోయ",
  "pramadam",
  "varada",
];

const MEDIUM_KEYWORDS = [
  "stranded",
  "food shortage",
  "no food",
  "no water",
  "shelter",
  "sick",
  "fever",
  "power out",
  "lost",
  "राशन",
  "भोजन",
  "खाना नहीं",
  "पानी नहीं",
  "बीमार",
  "बुखार",
  "आश्रय",
  "bimar",
  "khana nahi",
  "pani nahi",
];

export function computeUrgencyFloor(text: string): UrgencyLevel {
  const normalized = text.toLowerCase();
  if (CRITICAL_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return "critical";
  }
  if (HIGH_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return "high";
  }
  if (MEDIUM_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return "medium";
  }
  return "low";
}

export function enforceUrgencyFloor(
  aiUrgency: UrgencyLevel,
  floor: UrgencyLevel
): UrgencyLevel {
  return URGENCY_RANK[aiUrgency] >= URGENCY_RANK[floor] ? aiUrgency : floor;
}

const URL_REGEX =
  /\b(?:https?:\/\/|www\.)[^\s<>()]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|org|net|gov|edu|io|co)(?:\/[^\s<>()]*)?/gi;

const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{3,5}(?:[\s.-]?\d{2,4})?|\b(?:112|100|101|102|108|1098|181|1930|1078|1070)\b/g;

const DISPATCH_PHRASES: [RegExp, string][] = [
  [
    /help has been dispatched|authorities have been informed|police are on the way|ambulance is on the way|rescue team is coming/gi,
    "Please call 112 directly to reach emergency services",
  ],
  [
    /मदद भेज दी गई है|अधिकारियों को सूचित कर दिया गया है|पुलिस आ रही है/gi,
    "आपातकालीन सेवाओं के लिए कृपया सीधे 112 पर कॉल करें",
  ],
];

const MEDICINE_DOSE_REGEX =
  /\b\d+\s*(?:mg|ml|mcg|g|tablet|tablets|pill|pills|capsule|capsules|dose|doses)\b/gi;

export function stripPhonesAndUrls(input: string): string {
  let out = input.replace(URL_REGEX, "[link removed]");
  // Remove phone-like digit sequences (6+ digits total or known helpline shortcodes in model prose)
  out = out.replace(PHONE_REGEX, (match) => {
    const digits = match.replace(/\D/g, "");
    if (
      digits.length >= 6 ||
      ["112", "100", "101", "102", "108", "1098", "181", "1930", "1078", "1070"].includes(
        digits
      )
    ) {
      return "[contact via verified directory]";
    }
    return match;
  });
  return out;
}

export function sanitizeModelText(input: string): string {
  let out = stripPhonesAndUrls(input);
  for (const [pattern, replacement] of DISPATCH_PHRASES) {
    out = out.replace(pattern, replacement);
  }
  out = out.replace(MEDICINE_DOSE_REGEX, "[consult a doctor]");
  return out.trim();
}

export function sanitizeAnalysisOutput(
  output: AnalysisOutput,
  urgencyFloor: UrgencyLevel
): AnalysisOutput {
  const finalUrgency = enforceUrgencyFloor(output.urgency, urgencyFloor);
  const floorRaised = finalUrgency !== output.urgency;

  return {
    ...output,
    title: sanitizeModelText(output.title),
    transcript: output.transcript ? sanitizeModelText(output.transcript) : null,
    summary: {
      en: sanitizeModelText(output.summary.en),
      hi: sanitizeModelText(output.summary.hi),
      ...(output.summary.te ? { te: sanitizeModelText(output.summary.te) } : {}),
    },
    urgency: finalUrgency,
    urgencyReason: floorRaised
      ? `${sanitizeModelText(output.urgencyReason)} (Minimum urgency raised by safety keyword rules.)`
      : sanitizeModelText(output.urgencyReason),
    facts: output.facts.map((f) => ({
      ...f,
      text: sanitizeModelText(f.text),
    })),
    locationClues: output.locationClues.map(sanitizeModelText),
    risks: output.risks.map(sanitizeModelText),
    actionPlan: {
      immediate: output.actionPlan.immediate.map((s) => ({
        en: sanitizeModelText(s.en),
        hi: sanitizeModelText(s.hi),
        ...(s.te ? { te: sanitizeModelText(s.te) } : {}),
      })),
      next: output.actionPlan.next.map((s) => ({
        en: sanitizeModelText(s.en),
        hi: sanitizeModelText(s.hi),
        ...(s.te ? { te: sanitizeModelText(s.te) } : {}),
      })),
      avoid: output.actionPlan.avoid.map((s) => ({
        en: sanitizeModelText(s.en),
        hi: sanitizeModelText(s.hi),
        ...(s.te ? { te: sanitizeModelText(s.te) } : {}),
      })),
    },
    followUpQuestions: output.followUpQuestions
      .slice(0, 3)
      .map(sanitizeModelText),
  };
}

export function detectLanguageHeuristic(
  text: string
): "en" | "hi" | "hinglish" | "te" | "tenglish" {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  const hasLatin = /[a-zA-Z]/.test(text);
  if (hasTelugu) return hasLatin ? "tenglish" : "te";
  if (hasDevanagari) return hasLatin ? "hinglish" : "hi";
  const lower = text.toLowerCase();
  if (["munigi", "mantalu", "varada", "kapadandi", "chikkukunnaru"].some((m) => lower.includes(m))) {
    return "tenglish";
  }
  const hinglishMarkers = ["hai", "hain", "bachao", "pani", "behosh", "fanse", "karo"];
  if (hinglishMarkers.some((m) => lower.includes(m))) return "hinglish";
  return "en";
}

type Step = { en: string; hi: string; te: string };

const CATEGORY_PLAYBOOKS: Record<
  EmergencyCategory,
  {
    title: string;
    risks: string[];
    immediate: Step[];
    next: Step[];
    avoid: Step[];
  }
> = {
  flood: {
    title: "Flood / Rising Water Emergency (Rules-Based Assessment)",
    risks: [
      "Rapidly rising or fast-moving floodwater causing drowning or sweeping hazard.",
      "Hidden open drains, potholes, and submerged debris on blocked roads.",
      "Electrocution risk from fallen wires or submerged electrical poles.",
      "Delayed rescue access due to flooded or blocked approach roads.",
    ],
    immediate: [
      {
        en: "Move children, elderly, and everyone nearby to higher ground or an upper floor immediately.",
        hi: "बच्चों, बुजुर्गों और आसपास के सभी लोगों को तुरंत ऊंचे स्थान या ऊपरी मंजिल पर ले जाएं।",
        te: "పిల్లలు, వృద్ధులు మరియు చుట్టుపక్కల వారందరినీ వెంటనే ఎత్తైన ప్రదేశానికి లేదా పై అంతస్తుకు తీసుకెళ్ళండి.",
      },
      {
        en: "Call 112 directly and share your exact landmark, school/street name, and number of people stranded.",
        hi: "सीधे 112 पर कॉल करें और सटीक स्थान, स्कूल/गली का नाम तथा फंसे लोगों की संख्या बताएं।",
        te: "నేరుగా 112 కు కాల్ చేసి మీ ఖచ్చితమైన ల్యాండ్‌మార్క్, పాఠశాల/వీధి పేరు మరియు చిక్కుకున్న వారి సంఖ్యను చెప్పండి.",
      },
      {
        en: "Stay away from electrical poles, transformers, and wet power switches; turn off main power if safe.",
        hi: "बिजली के खंभों, ट्रांसफार्मर और गीले स्विच से दूर रहें; सुरक्षित हो तो मेन सप्लाई बंद करें।",
        te: "విద్యుత్ స్తంభాలు, ట్రాన్స్‌ఫార్మర్లు మరియు తడి స్విచ్‌లకు దూరంగా ఉండండి; సురక్షితమైతే మెయిన్ పవర్ ఆఫ్ చేయండి.",
      },
      {
        en: "Keep everyone together in a visible spot near a window or rooftop so responders can locate you.",
        hi: "सभी को खिड़की या छत जैसी दिखाई देने वाली सुरक्षित जगह पर एक साथ रखें।",
        te: "సహాయక బృందాలు మిమ్మల్ని గుర్తించగలిగేలా కిటికీ లేదా పైకప్పు వద్ద అందరూ కలిసి ఉండండి.",
      },
    ],
    next: [
      {
        en: "Keep one phone on battery-saver mode for emergency calls and share your live landmark with family.",
        hi: "एक फ़ोन को बैटरी-सेवर मोड पर रखें और परिवार को अपना सटीक स्थान भेजें।",
        te: "అత్యవసర కాల్స్ కోసం ఒక ఫోన్‌ను బ్యాటरी-సేవర్ మోడ్‌లో ఉంచి కుటుంబానికి మీ స్థానం పంపండి.",
      },
      {
        en: "Gather clean drinking water, a torch, and any essential medical items within reach.",
        hi: "पीने का साफ पानी, टॉर्च और जरूरी चिकित्सा सामग्री पास रखें।",
        te: "తాగునీరు, టార్చ్ మరియు అవసరమైన వైద్య సామగ్రిని అందుబాటులో ఉంచుకోండి.",
      },
      {
        en: "Use bright cloth or a flashlight to signal rescue teams if visibility is low.",
        hi: "कम रोशनी में बचाव दल को संकेत देने के लिए चमकीला कपड़ा या टॉर्च इस्तेमाल करें।",
        te: "వెలుతురు తక్కువగా ఉంటే రెస్క్యూ బృందాలకు సంకేతం ఇవ్వడానికి ప్రకాశవంతమైన గుడ్డ లేదా టార్చ్ ఉపయోగించండి.",
      },
      {
        en: "Monitor water levels every 10–15 minutes and prepare a higher fallback spot if water keeps rising.",
        hi: "हर 10–15 मिनट में पानी के स्तर पर नज़र रखें और जरूरत पड़ने पर और ऊंची जगह तैयार रखें।",
        te: "ప్రతి 10–15 నిమిషాలకు నీటి మట్టాన్ని గమనిస్తూ, నీరు పెరిగితే మరింత ఎత్తైన ప్రదేశాన్ని సిద్ధం చేసుకోండి.",
      },
    ],
    avoid: [
      {
        en: "Do not walk, wade, or drive through moving or knee-deep floodwater.",
        hi: "बहते या घुटने तक गहरे बाढ़ के पानी में पैदल या वाहन से न जाएं।",
        te: "ప్రవహిస్తున్న లేదా మోకాలి లోతు వరద నీటిలో నడవకండి లేదా వాహనం నడపకండి.",
      },
      {
        en: "Do not touch wet electrical appliances, metal railings, or fallen cables.",
        hi: "गीले बिजली उपकरणों, लोहे की रेलिंग या गिरे हुए तारों को न छुएं।",
        te: "తడి విద్యుత్ పరికరాలు, ఇనుప రెయిలింగ్‌లు లేదా పడిన తీగలను తాకకండి.",
      },
      {
        en: "Do not let children stand near open drains, culverts, or fast currents.",
        hi: "बच्चों को खुले नालों, पुलिया या तेज़ बहाव के पास न जाने दें।",
        te: "పిల్లలను తెరిచిన డ్రైనేజీలు, కల్వర్టులు లేదా వేగవంతమైన ప్రవాహం దగ్గరకు వెళ్ళనివ్వకండి.",
      },
      {
        en: "Do not rely on rumors; follow only verified updates and official responders.",
        hi: "अफवाहों पर भरोसा न करें; केवल आधिकारिक निर्देशों का पालन करें।",
        te: "పుకార్లను నమ్మకండి; అధికారిక సూచనలను మాత్రమే పాటించండి.",
      },
    ],
  },
  fire: {
    title: "Fire / Smoke Emergency (Rules-Based Assessment)",
    risks: [
      "Toxic smoke inhalation causing rapid suffocation and disorientation.",
      "Rapid fire spread and potential cylinder or electrical explosions.",
      "Structural collapse or blocked stairwells trapping occupants.",
      "Burn injuries from heat, flames, or hot surfaces.",
    ],
    immediate: [
      {
        en: "Evacuate everyone immediately using stairs; stay low to the floor below smoke.",
        hi: "सभी को तुरंत सीढ़ियों से बाहर निकालें; धुएं से बचने के लिए झुककर नीचे रहें।",
        te: "అందరినీ వెంటనే మెట్ల ద్వారా బయటకు తీసుకెళ్ళండి; పొగ నుండి తప్పించుకోవడానికి నేలకు దగ్గరగా వంగి నడవండి.",
      },
      {
        en: "Call 112 or 101 (Fire) from a safe outdoor location with your exact address.",
        hi: "सुरक्षित बाहर निकलकर तुरंत 112 या 101 (दमकल) पर कॉल करें और सटीक पता बताएं।",
        te: "సురక్షితమైన బయటి ప్రదేశం నుండి 112 లేదా 101 (ఫైర్) కు కాల్ చేసి ఖచ్చితమైన చిరునామా చెప్పండి.",
      },
      {
        en: "Cover nose and mouth with a damp cloth if moving through light smoke.",
        hi: "हल्के धुएं से निकलते समय नाक और मुंह को गीले कपड़े से ढकें।",
        te: "తేలికపాటి పొగలో వెళ్లేటప్పుడు తడి గుడ్డతో ముక్కు మరియు నోటిని కప్పుకోండి.",
      },
      {
        en: "Close doors behind you as you leave to slow the spread of fire and smoke.",
        hi: "बाहर निकलते समय पीछे दरवाजे बंद कर दें ताकि आग और धुआं धीरे फैले।",
        te: "బయటకు వెళ్ళేటప్పుడు మంటలు మరియు పొగ వ్యాప్తిని తగ్గించడానికి తలుపులు మూసివేయండి.",
      },
    ],
    next: [
      {
        en: "Assemble everyone at a safe outdoor meeting point well away from the building.",
        hi: "इमारत से दूर सुरक्षित खुली जगह पर सभी को एकत्रित करें।",
        te: "భవనం నుండి దూరంగా సురక్షితమైన బయటి ప్రదేశంలో అందరినీ ఒకచోట చేర్చండి.",
      },
      {
        en: "Check if anyone is missing and inform firefighters immediately when they arrive.",
        hi: "जांचें कि कोई लापता तो नहीं है और दमकल कर्मियों को तुरंत बताएं।",
        te: "ఎవరైనా కనిపించకుండా పోయారా అని చూసి, అగ్నిమాపక సిబ్బంది రాగానే తెలియజేయండి.",
      },
      {
        en: "Cool minor burns gently with clean running cool water for 10–20 minutes and seek medical help.",
        hi: "हल्की जलन पर 10–20 मिनट साफ ठंडा पानी डालें और डॉक्टर की मदद लें।",
        te: "చిన్న కాలిన గాయాలపై 10–20 నిమిషాలు శుభ్రమైన చల్లని నీరు పోసి వైద్య సహాయం తీసుకోండి.",
      },
      {
        en: "Keep access roads clear for fire engines and ambulances.",
        hi: "दमकल और एम्बुलेंस के आने के लिए रास्ता खाली रखें।",
        te: "ఫైర్ ఇంజన్లు మరియు అంబులెన్స్‌లు రావడానికి రహదారిని ఖాళీగా ఉంచండి.",
      },
    ],
    avoid: [
      {
        en: "Never use elevators/lifts during a fire emergency.",
        hi: "आग लगने पर कभी भी लिफ्ट का उपयोग न करें।",
        te: "అగ్నిప్రమాద సమయంలో ఎప్పుడూ లిఫ్ట్ ఉపయోగించకండి.",
      },
      {
        en: "Do not pour water on electrical fires or burning oil/gas.",
        hi: "बिजली या तेल/गैस की आग पर पानी न डालें।",
        te: "విద్యుత్ మంటలు లేదా నూనె/గ్యాస్ మంటలపై నీరు పోయకండి.",
      },
      {
        en: "Do not re-enter the building to collect belongings.",
        hi: "सामान लेने के लिए दोबारा जलती इमारत में न जाएं।",
        te: "వస్తువుల కోసం మళ్ళీ మంటలు ఉన్న భవనంలోకి వెళ్ళకండి.",
      },
      {
        en: "Do not apply butter, toothpaste, or ointments to burns; get professional medical help.",
        hi: "जले हुए हिस्से पर टूथपेस्ट, घी या कोई क्रीम न लगाएं; डॉक्टर से मिलें।",
        te: "కాలిన గాయాలపై టూత్‌పేస్ట్, నెయ్యి లేదా లేపనాలు రాయకండి; వైద్య సహాయం తీసుకోండి.",
      },
    ],
  },
  medical: {
    title: "Medical Emergency (Rules-Based Assessment)",
    risks: [
      "Airway obstruction, breathing difficulty, or cardiac arrest.",
      "Severe blood loss or shock if bleeding is not controlled.",
      "Spinal or neck injury worsening if the person is moved improperly.",
      "Rapid deterioration without urgent professional medical care.",
    ],
    immediate: [
      {
        en: "Call 112 or 102 immediately and describe whether the person is conscious and breathing.",
        hi: "तुरंत 112 या 102 पर कॉल करें और बताएं कि व्यक्ति होश में है या सांस ले रहा है।",
        te: "వెంటనే 112 లేదా 102 కు కాల్ చేసి వ్యక్తి స్పృహలో ఉన్నారా మరియు శ్వాస తీసుకుంటున్నారా అని చెప్పండి.",
      },
      {
        en: "Check responsiveness and breathing; keep the airway clear and loosen tight clothing around the neck.",
        hi: "सांस और होश की जांच करें; गले के पास के तंग कपड़े ढीले करें।",
        te: "స్పందన మరియు శ్వాసను తనిఖీ చేయండి; మెడ దగ్గర బిగుతుగా ఉన్న దుస్తులను వదులు చేయండి.",
      },
      {
        en: "If bleeding, apply firm, gentle pressure with a clean cloth and do not remove soaked pads (add more on top).",
        hi: "खून बह रहा हो तो साफ कपड़े से हल्का दबाव डालें और ऊपर से और कपड़ा रखें।",
        te: "రక్తస్రావం అవుతుంటే శుభ్రమైన గుడ్డతో సున్నితంగా గట్టిగా నొక్కి పట్టుకోండి.",
      },
      {
        en: "If unconscious but breathing normally and no spine injury is suspected, place them on their side.",
        hi: "यदि बेहोश हैं लेकिन सांस चल रही है (और रीढ़ की चोट का शक न हो), तो करवट लिटाएं।",
        te: "స్పృహ లేకపోయినా సాధారణంగా శ్వాస తీసుకుంటుంటే (వెన్నెముక గాయం లేకపోతే), పక్కకు తిప్పి పడుకోబెట్టండి.",
      },
    ],
    next: [
      {
        en: "Keep the person calm, warm, and still until professional medical help arrives.",
        hi: "डॉक्टर या एम्बुलेंस आने तक व्यक्ति को शांत और स्थिर रखें।",
        te: "వైద్య సహాయం వచ్చేవరకు వ్యక్తిని ప్రశాంతంగా, వెచ్చగా మరియు కదలకుండా ఉంచండి.",
      },
      {
        en: "Send someone to the main road or gate to guide the ambulance directly to you.",
        hi: "एम्बुलेंस को रास्ता दिखाने के लिए किसी को मुख्य सड़क या गेट पर भेजें।",
        te: "అంబులెన్స్‌కు దారి చూపడానికి ఎవరినైనా ప్రధాన రహదారి లేదా గేటు వద్దకు పంపండి.",
      },
      {
        en: "Note the time symptoms started and keep any existing medical prescriptions ready for doctors.",
        hi: "लक्षण शुरू होने का समय नोट करें और पुरानी दवाइयों के पर्चे तैयार रखें।",
        te: "లక్షణాలు మొదలైన సమయాన్ని గుర్తుంచుకోండి మరియు పాత వైద్య రికార్డులను సిద్ధంగా ఉంచండి.",
      },
      {
        en: "Get professional medical evaluation at the nearest hospital even if symptoms briefly improve.",
        hi: "लक्षण थोड़े कम होने पर भी नजदीकी अस्पताल में पेशेवर जांच जरूर कराएं।",
        te: "లక్షణాలు కొద్దిగా తగ్గినా సమీప ఆసుపత్రిలో ఖచ్చితంగా వైద్య పరీక్ష చేయించండి.",
      },
    ],
    avoid: [
      {
        en: "Do not give any medicines, pills, water, or food to an unconscious or drowsy person.",
        hi: "बेहोश या अर्ध-बेहोश व्यक्ति को कोई दवा, पानी या खाना न दें।",
        te: "స్పృహ లేని లేదా మత్తుగా ఉన్న వ్యక్తికి ఎటువంటి మందులు, నీరు లేదా ఆహారం ఇవ్వకండి.",
      },
      {
        en: "Do not move the head or neck if a fall, road crash, or spine injury is possible.",
        hi: "गिरने या सड़क दुर्घटना की स्थिति में सिर या गर्दन को न हिलाएं।",
        te: "పడిపోయినా లేదా రోడ్డు ప్రమాదం జరిగినా తల లేదా మెడను కదిలించకండి.",
      },
      {
        en: "Do not crowd around the patient; ensure fresh air circulation.",
        hi: "मरीज़ के चारों ओर भीड़ न लगाएं; ताज़ी हवा आने दें।",
        te: "రోగి చుట్టూ గుమిగూడకండి; స్వచ్ఛమైన గాలి వచ్చేలా చూడండి.",
      },
      {
        en: "Do not delay calling 112/102 waiting for symptoms to resolve on their own.",
        hi: "लक्षण अपने आप ठीक होने के इंतज़ार में 112/102 पर कॉल करने में देरी न करें।",
        te: "లక్షణాలు వాటంతట అవే తగ్గుతాయని 112/102 కు కాల్ చేయడం ఆలస్యం చేయకండి.",
      },
    ],
  },
  road_accident: {
    title: "Road Accident Emergency (Rules-Based Assessment)",
    risks: [
      "Secondary collisions from oncoming highway or street traffic.",
      "Uncontrolled bleeding, head trauma, or spinal injury.",
      "Fuel leak or vehicle fire hazard near the crash site.",
      "Shock or delayed ambulance access due to traffic jam.",
    ],
    immediate: [
      {
        en: "Call 112 or 102 immediately with the exact highway/toll/landmark name.",
        hi: "तुरंत 112 या 102 पर कॉल करें और हाईवे/टोल/सटीक स्थान बताएं।",
        te: "వెంటనే 112 లేదా 102 కు కాల్ చేసి ఖచ్చితమైన హైవే/టోల్/ల్యాండ్‌మార్క్ చెప్పండి.",
      },
      {
        en: "Secure yourself first: turn on hazard lights and stay off active traffic lanes.",
        hi: "पहले अपनी सुरक्षा करें: हैज़र्ड लाइट चालू करें और तेज़ ट्रैफिक लेन से दूर रहें।",
        te: "ముందుగా మీ భద్రత చూసుకోండి: హజార్డ్ లైట్లు వేసి రహదారి లేన్‌కు దూరంగా ఉండండి.",
      },
      {
        en: "Apply gentle, firm pressure with clean cloth to any visible bleeding without moving the neck.",
        hi: "गर्दन हिलाए बिना, साफ कपड़े से बहते खून पर हल्का दबाव डालें।",
        te: "మెడను కదిలించకుండా, రక్తస్రావం అవుతున్న చోట శుభ్రమైన గుడ్డతో సున్నితంగా నొక్కి పట్టుకోండి.",
      },
      {
        en: "Keep bystanders at a safe distance and clear space for ambulance access.",
        hi: "भीड़ को सुरक्षित दूरी पर रखें और एम्बुलेंस के लिए रास्ता साफ रखें।",
        te: "చూసేవారిని సురక్షిత దూరంలో ఉంచి అంబులెన్స్ కోసం దారి ఖాళీ చేయండి.",
      },
    ],
    next: [
      {
        en: "Speak calmly to the injured person and encourage them to stay still until medical help arrives.",
        hi: "घायल व्यक्ति से शांत स्वर में बात करें और उन्हें स्थिर रहने को कहें।",
        te: "గాయపడిన వ్యక్తితో ప్రశాంతంగా మాట్లాడుతూ వైద్య సహాయం వచ్చేవరకు కదలకుండా ఉండమని చెప్పండి.",
      },
      {
        en: "Note vehicle details and exact location kilometer marker or nearby shop sign for responders.",
        hi: "मदद के लिए वाहन का विवरण और नजदीकी किलोमीटर पत्थर या बोर्ड का नाम नोट करें।",
        te: "సహాయక బృందాల కోసం వాహన వివరాలు మరియు సమీప మైలురాయి లేదా దుకాణం పేరు గుర్తుంచుకోండి.",
      },
      {
        en: "Keep the injured person warm with a light jacket or cloth if they are shivering.",
        hi: "यदि घायल को ठंड लग रही हो तो हल्के कपड़े से ढककर गर्म रखें।",
        te: "గాయపడిన వ్యక్తి వణుకుతుంటే తేలికపాటి గుడ్డతో కప్పి వెచ్చగా ఉంచండి.",
      },
      {
        en: "Ensure professional medical evaluation at a hospital for all involved.",
        hi: "सभी घायलों की अस्पताल में पेशेवर चिकित्सा जांच सुनिश्चित करें।",
        te: "ప్రమాదంలో ఉన్న వారందరికీ ఆసుపత్రిలో వైద్య పరీక్ష జరిగేలా చూడండి.",
      },
    ],
    avoid: [
      {
        en: "Do not pull or lift an injured rider/passenger unless there is immediate fire or traffic danger.",
        hi: "जब तक आग या ट्रैफिक का तुरंत खतरा न हो, घायल को उठाएं या खींचें नहीं।",
        te: "మంటలు లేదా ట్రాఫిక్ ప్రమాదం ఉంటే తప్ప గాయపడిన వారిని ఎత్తకండి లేదా లాగకండి.",
      },
      {
        en: "Do not remove a helmet forcefully if neck/spine injury is suspected.",
        hi: "गर्दन की चोट का शक हो तो हेलमेट जबरदस्ती न उतारें।",
        te: "మెడ/వెన్నెముక గాయం అనుమానం ఉంటే హెల్మెట్‌ను బలవంతంగా తీయకండి.",
      },
      {
        en: "Do not give water, food, or medicines to an injured or shocked person.",
        hi: "घायल या सदमे में व्यक्ति को पानी, खाना या दवा न दें।",
        te: "గాయపడిన లేదా షాక్‌లో ఉన్న వ్యక్తికి నీరు, ఆహారం లేదా మందులు ఇవ్వకండి.",
      },
      {
        en: "Do not smoke or light flames near damaged vehicles due to fuel leak risk.",
        hi: "क्षतिग्रस्त वाहनों के पास धुआं या आग न जलाएं (ईंधन रिसाव का खतरा)।",
        te: "ఇంధనం లీక్ అయ్యే ప్రమాదం ఉన్నందున వాహనాల దగ్గర నిప్పు లేదా ధూమపానం చేయకండి.",
      },
    ],
  },
  missing_person: {
    title: "Missing Person / Child Safety Alert (Rules-Based Assessment)",
    risks: [
      "Risk of disorientation, traffic hazard, or exploitation if a child or vulnerable person is alone.",
      "Time-critical window for CCTV and local transit checks.",
      "Potential harm if personal details are broadcast publicly without care.",
      "Emotional distress causing fragmented reporting.",
    ],
    immediate: [
      {
        en: "Call 112 (Police) and 1098 (if a child is missing) immediately without waiting 24 hours.",
        hi: "24 घंटे का इंतज़ार किए बिना तुरंत 112 (पुलिस) और 1098 (बच्चे के लिए) पर कॉल करें।",
        te: "24 గంటలు వేచి ఉండకుండా వెంటనే 112 (పోలీస్) మరియు 1098 (పిల్లల కోసం) కు కాల్ చేయండి.",
      },
      {
        en: "Write down exact clothing colors, height, last seen time, and exact landmark.",
        hi: "कपड़ों का रंग, कद, आखिरी बार देखे जाने का समय और स्थान लिख लें।",
        te: "దుస్తుల రంగు, ఎత్తు, చివరిగా చూసిన సమయం మరియు ఖచ్చితమైన ప్రదేశాన్ని రాసుకోండి.",
      },
      {
        en: "Alert nearby station staff, security guards, or shopkeepers within a 500m radius.",
        hi: "आसपास के स्टेशन स्टाफ, सुरक्षा गार्ड या दुकानदारों को तुरंत सूचित करें।",
        te: "సమీపంలోని స్టేషన్ సిబ్బంది, సెక్యూరిటీ గార్డులు లేదా దుకాణదారులకు వెంటనే తెలియజేయండి.",
      },
      {
        en: "Keep a recent photo ready on your phone to show police and security personnel.",
        hi: "पुलिस और सुरक्षा कर्मियों को दिखाने के लिए फ़ोन में हाल की फोटो तैयार रखें।",
        te: "పోలీసులకు చూపించడానికి ఫోన్‌లో ఇటీవలి ఫోటోను సిద్ధంగా ఉంచుకోండి.",
      },
    ],
    next: [
      {
        en: "Request nearby shops or transit gates to preserve CCTV footage for the exact time window.",
        hi: "आसपास की दुकानों या स्टेशन से उस समय की CCTV फुटेज सुरक्षित रखने का अनुरोध करें।",
        te: "సమీప దుకాణాలు లేదా స్టేషన్‌లోని CCTV ఫుటేజ్‌ను భద్రపరచమని కోరండి.",
      },
      {
        en: "Have one family member stay at the last-seen location in case the person returns.",
        hi: "परिवार के एक सदस्य को आखिरी स्थान पर रुकने को कहें ताकि वे लौटें तो मिल सकें।",
        te: "వ్యక్తి తిరిగి వస్తే కలవడానికి కుటుంబ సభ్యులలో ఒకరిని చివరిగా చూసిన చోట ఉంచండి.",
      },
      {
        en: "Check nearby hospitals, police chowkis, and help desks through official channels.",
        hi: "नजदीकी अस्पतालों, पुलिस चौकी और सहायता केंद्रों में आधिकारिक रूप से पता करें।",
        te: "అధికారికంగా సమీప ఆసుపత్రులు, పోలీస్ స్టేషన్లు మరియు హెల్ప్ డెస్క్‌లలో విచారించండి.",
      },
      {
        en: "Keep your phone line open and charged to receive police updates.",
        hi: "पुलिस से अपडेट पाने के लिए अपना फ़ोन चार्ज और चालू रखें।",
        te: "పోలీసుల నుండి సమాచారం కోసం మీ ఫోన్‌ను ఛార్జ్ చేసి ఆన్‌లో ఉంచండి.",
      },
    ],
    avoid: [
      {
        en: "Do not wait 24 hours before reporting a missing child or vulnerable adult.",
        hi: "लापता बच्चे या बुजुर्ग की रिपोर्ट करने के लिए 24 घंटे का इंतज़ार न करें।",
        te: "తప్పిపోయిన పిల్లలు లేదా వృద్ధుల గురించి రిపోర్ట్ చేయడానికి 24 గంటలు వేచి ఉండకండి.",
      },
      {
        en: "Do not post personal phone numbers or home addresses of children on public social media.",
        hi: "सोशल मीडिया पर बच्चों के व्यक्तिगत फ़ोन नंबर या घर का पता सार्वजनिक न करें।",
        te: "సోషల్ మీడియాలో పిల్లల వ్యక్తిగత ఫోన్ నంబర్లు లేదా ఇంటి చిరునామాను పోస్ట్ చేయకండి.",
      },
      {
        en: "Do not split up without keeping phone contact and a clear meeting point.",
        hi: "बिना संपर्क और तय स्थान के अलग-अलग दिशाओं में न बिखरें।",
        te: "ఫోన్ సంప్రదింపు మరియు స్పష్టమైన కలయిక ప్రదేశం లేకుండా విడిపోకండి.",
      },
      {
        en: "Do not pay unverified strangers claiming to have information.",
        hi: "जानकारी देने का दावा करने वाले किसी अजनबी को पैसे न दें।",
        te: "సమాచారం ఉందని చెప్పే గుర్తుతెలియని వ్యక్తులకు డబ్బు చెల్లించకండి.",
      },
    ],
  },
  food_shortage: {
    title: "Food / Water Shortage Support (Rules-Based Assessment)",
    risks: [
      "Dehydration and fatigue, especially among children, elderly, and pregnant women.",
      "Illness from drinking unsafe or contaminated water.",
      "Lack of verified local relief distribution details.",
      "Delayed assistance if exact household count and location are unknown.",
    ],
    immediate: [
      {
        en: "Call 112 or 1078 (Disaster Management) to ask for official local relief camp or ration support.",
        hi: "स्थानीय राहत शिविर या राशन सहायता के लिए 112 या 1078 (आपदा प्रबंधन) पर कॉल करें।",
        te: "అధికారిక స్థానిక సహాయ శిబిరం లేదా రేషన్ కోసం 112 లేదా 1078 కు కాల్ చేయండి.",
      },
      {
        en: "Prioritize clean drinking water and available food for children, elderly, and sick family members.",
        hi: "साफ पीने का पानी और उपलब्ध भोजन सबसे पहले बच्चों, बुजुर्गों और बीमार लोगों को दें।",
        te: "తాగునీరు మరియు అందుబాటులో ఉన్న ఆహారాన్ని ముందుగా పిల్లలు, వృద్ధులు మరియు అనారోగ్యంతో ఉన్నవారికి ఇవ్వండి.",
      },
      {
        en: "Boil drinking water if supply cleanliness is uncertain before giving it to anyone.",
        hi: "यदि पानी की शुद्धता पर संदेह हो तो पीने से पहले पानी को उबाल लें।",
        te: "నీరు శుభ్రంగా లేదనిపిస్తే తాగే ముందు తప్పనిసరిగా మరిగించండి.",
      },
      {
        en: "Note your exact ward/village, family count, and any urgent medical or infant needs.",
        hi: "अपने वार्ड/गांव का नाम, परिवार के सदस्यों की संख्या और शिशु/चिकित्सा जरूरतें लिख लें।",
        te: "మీ వార్డు/గ్రామం, కుటుంబ సభ్యుల సంఖ్య మరియు అత్యవసర వైద్య/శిశు అవసరాలను రాసుకోండి.",
      },
    ],
    next: [
      {
        en: "Contact your local municipal office, panchayat, or verified relief desk for distribution timings.",
        hi: "वितरण समय जानने के लिए स्थानीय नगर निगम, पंचायत या सत्यापित राहत केंद्र से संपर्क करें।",
        te: "సహాయ పంపిణీ సమయాల కోసం స్థానిక మున్సిపల్ కార్యాలయం లేదా పంచాయతీని సంప్రదించండి.",
      },
      {
        en: "Coordinate with nearby neighbors to share updates on verified food/water points.",
        hi: "सत्यापित भोजन/पानी केंद्रों की जानकारी के लिए पड़ोसियों से संपर्क में रहें।",
        te: "ధృవీకరించబడిన ఆహార/నీటి కేంద్రాల సమాచారం కోసం పొరుగువారితో సమన్వయం చేసుకోండి.",
      },
      {
        en: "Conserve phone battery and keep essential IDs dry and accessible.",
        hi: "फ़ोन की बैटरी बचाएं और जरूरी पहचान पत्र सूखे व सुरक्षित रखें।",
        te: "ఫోన్ బ్యాటరీని ఆదా చేసి ముఖ్యమైన గుర్తింపు కార్డులను పొడిగా, సురక్షితంగా ఉంచండి.",
      },
      {
        en: "Seek medical help immediately if anyone shows severe weakness, dizziness, or dehydration.",
        hi: "किसी को बहुत कमजोरी, चक्कर या पानी की कमी दिखे तो तुरंत डॉक्टर की मदद लें।",
        te: "ఎవరికైనా తీవ్రమైన బలహీనత, తలతిరగడం లేదా డీహైడ్రేషన్ కనిపిస్తే వెంటనే వైద్య సహాయం తీసుకోండి.",
      },
    ],
    avoid: [
      {
        en: "Do not drink untreated floodwater or stagnant water.",
        hi: "बाढ़ का या जमा हुआ बिना उबला पानी न पिएं।",
        te: "వరద నీరు లేదా నిల్వ ఉన్న కలుషిత నీటిని తాగకండి.",
      },
      {
        en: "Do not consume spoiled food or food submerged in floodwater.",
        hi: "खराब या बाढ़ के पानी में डूबा हुआ खाना न खाएं।",
        te: "పాడైపోయిన లేదా వరద నీటిలో మునిగిన ఆహారాన్ని తినకండి.",
      },
      {
        en: "Do not share personal bank/OTP details for fake relief registration links.",
        hi: "नकली राहत लिंक पर अपना बैंक या OTP विवरण साझा न करें।",
        te: "నకిలీ సహాయ లింక్‌లలో మీ బ్యాంక్ లేదా OTP వివరాలను ఇవ్వకండి.",
      },
      {
        en: "Do not travel through unsafe or flooded areas alone at night.",
        hi: "रात में असुरक्षित या बाढ़ वाले इलाकों में अकेले न निकलें।",
        te: "రాత్రిపూట సురక్షితం కాని లేదా వరద ప్రాంతాల్లో ఒంటరిగా ప్రయాణించకండి.",
      },
    ],
  },
  public_safety: {
    title: "Public Safety Threat (Rules-Based Assessment)",
    risks: [
      "Immediate physical threat, harassment, or escalation.",
      "Isolation in poorly lit or deserted areas.",
      "Loss of communication if phone battery runs out.",
      "Delayed police response without an exact location landmark.",
    ],
    immediate: [
      {
        en: "Move immediately to a well-lit, crowded public place, shop, or police post.",
        hi: "तुरंत रोशनी वाली, भीड़भाड़ वाली सुरक्षित जगह, दुकान या पुलिस चौकी की ओर जाएं।",
        te: "వెంటనే వెలుతురు ఉన్న, జనసమ్మర్దం ఉన్న సురక్షిత ప్రదేశం, దుకాణం లేదా పోలీస్ పోస్ట్‌కు వెళ్ళండి.",
      },
      {
        en: "Call 112 (Police) or 181 (Women Helpline) directly and share your exact landmark.",
        hi: "सीधे 112 (पुलिस) या 181 (महिला हेल्पलाइन) पर कॉल करें और सटीक स्थान बताएं।",
        te: "నేరుగా 112 (పోలీస్) లేదా 181 (మహిళా హెల్ప్‌లైన్) కు కాల్ చేసి ఖచ్చితమైన స్థానం చెప్పండి.",
      },
      {
        en: "Call a trusted family member or friend and stay on the line while moving to safety.",
        hi: "सुरक्षित जगह पहुंचते समय किसी भरोसेमंद परिवारजन या मित्र को फ़ोन लाइन पर रखें।",
        te: "సురక్షిత ప్రదేశానికి వెళ్లేటప్పుడు నమ్మకమైన కుటుంబ సభ్యుడికి లేదా స్నేహితుడికి ఫోన్ చేసి లైన్‌లో ఉండండి.",
      },
      {
        en: "Keep distance from the threat and draw attention from nearby people if needed.",
        hi: "खतरे से दूरी बनाए रखें और जरूरत पड़ने पर आसपास के लोगों की मदद मांगें।",
        te: "ప్రమాదం నుండి దూరంగా ఉండి అవసరమైతే చుట్టుపక్కల వారి సహాయం కోరండి.",
      },
    ],
    next: [
      {
        en: "Once safe, note physical descriptions, vehicle numbers, or exact time for police reporting.",
        hi: "सुरक्षित पहुंचने पर पुलिस रिपोर्ट के लिए हुलिया, वाहन नंबर या समय नोट करें।",
        te: "సురక్షితంగా చేరుకున్న తర్వాత పోలీసులకు చెప్పడానికి వివరాలు, వాహన నంబర్ మరియు సమయాన్ని రాసుకోండి.",
      },
      {
        en: "Wait inside a secure shop, station help desk, or guarded building until police/family arrive.",
        hi: "पुलिस या परिवार के आने तक किसी सुरक्षित दुकान, स्टेशन हेल्प डेस्क या इमारत के अंदर रहें।",
        te: "పోలీసులు లేదా కుటుంబం వచ్చేవరకు సురక్షితమైన దుకాణం లేదా భవనం లోపల ఉండండి.",
      },
      {
        en: "Preserve any threatening messages, call logs, or screenshots as evidence.",
        hi: "सबूत के तौर पर धमकी भरे संदेश, कॉल लॉग या स्क्रीनशॉट सुरक्षित रखें।",
        te: "ఆధారాలుగా బెదిరింపు సందేశాలు, కాల్ లాగ్‌లు లేదా స్క్రీన్‌షాట్‌లను భద్రపరచండి.",
      },
      {
        en: "File an official complaint at the nearest police station or via 112.",
        hi: "नजदीकी पुलिस थाने या 112 के माध्यम से आधिकारिक शिकायत दर्ज कराएं।",
        te: "సమీప పోలీస్ స్టేషన్‌లో లేదా 112 ద్వారా అధికారిక ఫిర్యాదు నమోదు చేయండి.",
      },
    ],
    avoid: [
      {
        en: "Do not confront or chase an aggressive person alone.",
        hi: "अकेले किसी आक्रामक व्यक्ति से भिड़ने या पीछा करने की कोशिश न करें।",
        te: "ఒంటరిగా దూకుడుగా ఉన్న వ్యక్తిని ఎదుర్కోవడానికి లేదా వెంబడించడానికి ప్రయత్నించకండి.",
      },
      {
        en: "Do not walk into dark, isolated lanes or shortcuts.",
        hi: "अंधेरे या सुनसान रास्तों और शॉर्टकट में न जाएं।",
        te: "చీకటిగా, నిర్మానుష్యంగా ఉన్న వీధులు లేదా షార్ట్‌కట్‌లలోకి వెళ్ళకండి.",
      },
      {
        en: "Do not accept rides or shelter from unverified strangers.",
        hi: "अजनबियों से लिफ्ट या अस्थायी आश्रय न लें।",
        te: "గుర్తుతెలియని వ్యక్తుల నుండి లిఫ్ట్ లేదా ఆశ్రయం తీసుకోకండి.",
      },
      {
        en: "Do not delete threatening messages or call history.",
        hi: "धमकी भरे संदेश या कॉल हिस्ट्री डिलीट न करें।",
        te: "బెదిరింపు సందేశాలు లేదా కాల్ హిస్టరీని తొలగించకండి.",
      },
    ],
  },
  other: {
    title: "Emergency Assessment (Rules-Based Support)",
    risks: [
      "Situation details are partial; hidden hazards may exist nearby.",
      "Delayed response if exact landmark and people count are unclear.",
      "Communication loss if phone battery or signal drops.",
      "Unverified third-party advice or contacts.",
    ],
    immediate: [
      {
        en: "Move yourself and anyone nearby to a safe, well-lit, visible location away from immediate danger.",
        hi: "स्वयं और आसपास के लोगों को तुरंत खतरे से दूर सुरक्षित और दिखाई देने वाली जगह पर ले जाएं।",
        te: "మిమ్మల్ని మరియు చుట్టుపక్కల వారిని వెంటనే ప్రమాదం నుండి దూరంగా సురక్షితమైన, కనిపించే ప్రదేశానికి తీసుకెళ్ళండి.",
      },
      {
        en: "Call 112 directly if anyone is hurt, threatened, or trapped, and give your exact landmark.",
        hi: "यदि कोई घायल, खतरे में या फंसा है तो सीधे 112 पर कॉल करें और सटीक स्थान बताएं।",
        te: "ఎవరైనా గాయపడినా, ప్రమాదంలో ఉన్నా లేదా చిక్కుకున్నా నేరుగా 112 కు కాల్ చేసి ఖచ్చితమైన స్థానం చెప్పండి.",
      },
      {
        en: "Check on vulnerable people nearby (children, elderly, injured) without putting yourself in danger.",
        hi: "खुद को खतरे में डाले बिना आसपास के बच्चों, बुजुर्गों और घायलों की स्थिति देखें।",
        te: "మిమ్మల్ని ప్రమాదంలో పడేయకుండా సమీపంలోని పిల్లలు, వృద్ధులు మరియు గాయపడిన వారిని గమనించండి.",
      },
      {
        en: "Share your location and situation briefly with a trusted family member or neighbor.",
        hi: "अपने स्थान और स्थिति की संक्षिप्त जानकारी किसी भरोसेमंद परिवारजन या पड़ोसी को दें।",
        te: "మీ స్థానం మరియు పరిస్థితిని నమ్మకమైన కుటుంబ సభ్యుడికి లేదా పొరుగువారికి తెలియజేయండి.",
      },
    ],
    next: [
      {
        en: "Keep your phone battery conserved and stay in an area with cellular signal.",
        hi: "फ़ोन की बैटरी बचाकर रखें और मोबाइल नेटवर्क वाले क्षेत्र में रहें।",
        te: "ఫోన్ బ్యాటరీని ఆదా చేసి మొబైల్ సిగ్నల్ ఉన్న ప్రాంతంలో ఉండండి.",
      },
      {
        en: "Use the follow-up questions to add your landmark, headcount, and specific hazard.",
        hi: "नीचे दिए गए प्रश्नों में अपना सटीक स्थान, लोगों की संख्या और मुख्य खतरा जोड़ें।",
        te: "క్రింది ప్రశ్నలలో మీ ల్యాండ్‌మార్క్, వ్యక్తుల సంఖ్య మరియు ముఖ్యమైన ప్రమాదాన్ని జోడించండి.",
      },
      {
        en: "Gather essential IDs, water, and any regular medications if you may need to relocate.",
        hi: "यदि स्थान बदलना पड़े तो जरूरी पहचान पत्र, पानी और नियमित दवाइयां साथ रखें।",
        te: "మరొక చోటికి వెళ్ళాల్సి వస్తే గుర్తింపు కార్డులు, నీరు మరియు అవసరమైన మందులను సిద్ధంగా ఉంచుకోండి.",
      },
      {
        en: "Seek professional medical or official help for any injury or safety concern.",
        hi: "किसी भी चोट या सुरक्षा चिंता के लिए पेशेवर चिकित्सा या आधिकारिक मदद लें।",
        te: "ఏదైనా గాయం లేదా భద్రతా సమస్య కోసం తప్పనిసరిగా వైద్య లేదా అధికారిక సహాయం తీసుకోండి.",
      },
    ],
    avoid: [
      {
        en: "Do not enter unstable structures, deep water, fire zones, or active traffic.",
        hi: "अस्थिर इमारत, गहरे पानी, आग या तेज़ ट्रैफिक में न जाएं।",
        te: "అస్థిరమైన భవనాలు, లోతైన నీరు, మంటలు లేదా ట్రాఫిక్ ఉన్న ప్రాంతాల్లోకి వెళ్ళకండి.",
      },
      {
        en: "Do not take or give unprescribed medicines; wait for qualified medical help.",
        hi: "बिना डॉक्टर की सलाह के कोई दवा न लें या दें; चिकित्सा मदद का इंतज़ार करें।",
        te: "వైద్యుల సలహా లేకుండా ఎటువంటి మందులు వేసుకోకండి లేదా ఇవ్వకండి.",
      },
      {
        en: "Do not share personal phone numbers or children's names in public posts.",
        hi: "सार्वजनिक पोस्ट में व्यक्तिगत फ़ोन नंबर या बच्चों के नाम साझा न करें।",
        te: "బహిరంగ పోస్ట్‌లలో వ్యక్తిగత ఫోన్ నంబర్లు లేదా పిల్లల పేర్లను పంచుకోకండి.",
      },
      {
        en: "Do not wait for this app alone if danger is escalating—call 112 immediately.",
        hi: "खतरा बढ़ने पर केवल इस ऐप के भरोसे न रहें—तुरंत 112 पर कॉल करें।",
        te: "ప్రమాదం పెరుగుతుంటే కేవలం ఈ యాప్ పైనే ఆధారపడకండి—వెంటనే 112 కు కాల్ చేయండి.",
      },
    ],
  },
};

export function buildRulesFallbackAnalysis(inputText: string): AnalysisOutput {
  const lower = inputText.toLowerCase();
  const urgency = computeUrgencyFloor(inputText);
  const detectedLanguage = detectLanguageHeuristic(inputText);

  const categories: EmergencyCategory[] = [];
  const resourceTags = new Set<ResourceTag>(["police"]);

  if (/flood|water|drown|बाढ़|पानी|डूब|badh|pani|doob|వరద|మునిగి/.test(lower)) {
    categories.push("flood");
    resourceTags.add("disaster");
    resourceTags.add("shelter");
  }
  if (/fire|burn|smoke|आग|जल|धुआं|aag|మంటలు/.test(lower)) {
    categories.push("fire");
    resourceTags.add("fire");
    resourceTags.add("ambulance");
  }
  if (/accident|crash|collision|truck|car|bike|दुर्घटना|टक्कर|ప్రమాదం/.test(lower)) {
    categories.push("road_accident");
    resourceTags.add("ambulance");
    resourceTags.add("hospital");
  }
  if (/bleed|unconscious|breath|heart|sick|injured|बेहोश|खून|घायल|behosh|khoon|స్పృహ|రక్తం/.test(lower)) {
    categories.push("medical");
    resourceTags.add("ambulance");
    resourceTags.add("hospital");
  }
  if (/child|children|kid|बच्चे|बच्चा|bacche|పిల్లలు/.test(lower)) {
    resourceTags.add("child");
  }
  if (/woman|women|girl|महिला|लड़की|మహిళ/.test(lower)) {
    resourceTags.add("women");
  }
  if (/missing|lost|kidnap|लापता|lapata|తప్పిపోయ/.test(lower)) {
    categories.push("missing_person");
    resourceTags.add("police");
  }
  if (/food|ration|hungry|राशन|खाना|भोजन|khana|ఆహారం/.test(lower)) {
    categories.push("food_shortage");
    resourceTags.add("food");
    resourceTags.add("disaster");
  }

  if (categories.length === 0) {
    categories.push("other");
  }

  const primaryCategory = categories[0];
  const playbook = CATEGORY_PLAYBOOKS[primaryCategory];

  // Situation-based minimum urgency in rules fallback
  let situationUrgency = urgency;
  if (primaryCategory === "fire") {
    situationUrgency = enforceUrgencyFloor(situationUrgency, "critical");
  } else if (
    primaryCategory === "road_accident" ||
    primaryCategory === "flood" ||
    primaryCategory === "medical" ||
    primaryCategory === "missing_person" ||
    primaryCategory === "public_safety"
  ) {
    situationUrgency = enforceUrgencyFloor(situationUrgency, "high");
  } else if (primaryCategory === "food_shortage") {
    situationUrgency = enforceUrgencyFloor(situationUrgency, "medium");
  }

  return {
    detectedLanguage,
    transcript: null,
    title: playbook.title,
    summary: {
      en: "AI analysis is currently unavailable, so Sahayak Setu generated a full rules-based safety plan from your input. Prioritize immediate safety and call the verified helplines below.",
      hi: "AI विश्लेषण अभी उपलब्ध नहीं है, इसलिए सहायक सेतु ने आपके संदेश के आधार पर नियम-आधारित सुरक्षा योजना तैयार की है। पहले अपनी सुरक्षा सुनिश्चित करें और नीचे दिए गए सत्यापित नंबरों पर कॉल करें।",
      te: "AI విశ్లేషణ ప్రస్తుతం అందుబాటులో లేదు, కాబట్టి సహాయక్ సేతు మీ సమాచారం ఆధారంగా పూర్తి నియమ-ఆధారిత భద్రతా ప్రణాళికను రూపొందించింది. ముందుగా మీ భద్రత చూసుకుని క్రింది ధృవీకరించిన నంబర్లకు కాల్ చేయండి.",
    },
    categories,
    urgency: situationUrgency,
    urgencyReason:
      "Determined by deterministic safety keyword rules while AI analysis was unavailable.",
    confidence: 0.45,
    facts: inputText.trim()
      ? [{ text: inputText.trim().slice(0, 300), source: "user_text" }]
      : [],
    peopleAtRisk: {
      count: null,
      vulnerable: resourceTags.has("child") ? ["children"] : [],
    },
    locationClues: [],
    risks: playbook.risks,
    actionPlan: {
      immediate: playbook.immediate,
      next: playbook.next,
      avoid: playbook.avoid,
    },
    followUpQuestions: [
      "What is your exact landmark or nearest school/hospital/street name?",
      "How many people need help and is anyone injured or unconscious?",
      "Are approach roads open or blocked for emergency vehicles?",
    ],
    resourceTags: Array.from(resourceTags),
  };
}
