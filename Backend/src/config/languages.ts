export type SupportedLanguageCode =
  | "en-IN"
  | "hi-IN"
  | "te-IN"
  | "ta-IN"
  | "kn-IN"
  | "ml-IN";

export interface LanguageOption {
  digit: string;
  code: SupportedLanguageCode;
  name: string;
  nativePrompt: string;
  twilioSayLang: string;
  deepgramCode: string;
  greetingTemplate: (ownerName: string) => string;
  wrapUpPhrase: string;
  goodbyePhrase: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    digit: "1",
    code: "en-IN",
    name: "English",
    nativePrompt: "For English, press 1.",
    twilioSayLang: "en-IN",
    deepgramCode: "en-IN",
    greetingTemplate: (owner) =>
      `Hello! ${owner} is currently busy or unable to answer. I am their personal assistant. How can I help you or take a message?`,
    wrapUpPhrase:
      "We are almost out of time on this call, so please share any final details quickly.",
    goodbyePhrase:
      "Thank you for calling. I have noted your message and will pass it along. Goodbye.",
  },
  {
    digit: "2",
    code: "hi-IN",
    name: "Hindi",
    nativePrompt: "हिंदी के लिए 2 दबाएं।",
    twilioSayLang: "hi-IN",
    deepgramCode: "hi",
    greetingTemplate: (owner) =>
      `नमस्ते! ${owner} अभी व्यस्त हैं या कॉल नहीं उठा पा रहे हैं। मैं उनका पर्सनल असिस्टेंट हूँ। बताइए मैं आपकी क्या मदद कर सकता हूँ या क्या संदेश लिख लूँ?`,
    wrapUpPhrase:
      "हमारा कॉल समय लगभग समाप्त हो रहा है, कृपया जल्दी से अपनी अंतिम बात बता दें।",
    goodbyePhrase:
      "कॉल करने के लिए धन्यवाद। मैंने आपका संदेश नोट कर लिया है। नमस्ते।",
  },
  {
    digit: "3",
    code: "te-IN",
    name: "Telugu",
    nativePrompt: "తెలుగు కోసం 3 నొక్కండి.",
    twilioSayLang: "te-IN",
    deepgramCode: "te",
    greetingTemplate: (owner) =>
      `నమస్కారం! ${owner} ప్రస్తుతం బిజీగా ఉన్నారు లేదా కాల్ లిఫ్ట్ చేయలేకపోతున్నారు. నేను వారి పర్సనల్ అసిస్టెంట్‌ను. మీకు ఏమి సహాయం కావాలి లేదా ఏదైనా సందేశం ఇవ్వాలా?`,
    wrapUpPhrase:
      "ఈ కాల్ సమయం దాదాపు పూర్తవుతోంది, దయచేసి చివరి వివరాలు త్వరగా చెప్పండి.",
    goodbyePhrase:
      "కాల్ చేసినందుకు ధన్యవాదాలు. మీ సందేశాన్ని నేను నోట్ చేసుకున్నాను. నమస్కారం.",
  },
  {
    digit: "4",
    code: "ta-IN",
    name: "Tamil",
    nativePrompt: "தமிழுக்கு 4 ஐ அழுத்தவும்.",
    twilioSayLang: "ta-IN",
    deepgramCode: "ta",
    greetingTemplate: (owner) =>
      `வணக்கம்! ${owner} தற்போது பிஸியாக உள்ளார் அல்லது அழைப்பை எடுக்க முடியவில்லை. நான் அவருடைய உதவியாளர். நான் உங்களுக்கு எப்படி உதவ முடியும் அல்லது செய்தி ஏதேனும் பதிவு செய்யவா?`,
    wrapUpPhrase:
      "இந்த அழைப்பின் நேரம் முடியப்போகிறது, தயவுசெய்து இறுதி விவரங்களை விரைவாகக் கூறவும்.",
    goodbyePhrase:
      "அழைத்ததற்கு நன்றி. உங்கள் செய்தியை குறித்துக் கொண்டேன். வணக்கம்.",
  },
  {
    digit: "5",
    code: "kn-IN",
    name: "Kannada",
    nativePrompt: "ಕನ್ನಡಕ್ಕಾಗಿ 5 ಒತ್ತಿರಿ.",
    twilioSayLang: "kn-IN",
    deepgramCode: "kn",
    greetingTemplate: (owner) =>
      `ನಮಸ್ಕಾರ! ${owner} ಈಗ ಬ್ಯುಸಿಯಾಗಿದ್ದಾರೆ ಅಥವಾ ಕರೆ ಸ್ವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ನಾನು ಅವರ ವೈಯಕ್ತಿಕ ಸಹಾಯಕ. ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು ಅಥವಾ ಸಂದೇಶವನ್ನು ಬರೆದುಕೊಳ್ಳಲೇ?`,
    wrapUpPhrase:
      "ಈ ಕರೆಯ ಸಮಯ ಮುಗಿಯುತ್ತಿದೆ, ದಯವಿಟ್ಟು ಕೊನೆಯ ವಿವರಗಳನ್ನು ಬೇಗ ತಿಳಿಸಿ.",
    goodbyePhrase:
      "ಕರೆ ಮಾಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ನಾನು ಬರೆದುಕೊಂಡಿದ್ದೇನೆ. ನಮಸ್ಕಾರ.",
  },
  {
    digit: "6",
    code: "ml-IN",
    name: "Malayalam",
    nativePrompt: "മലയാളത്തിനായി 6 അമർത്തുക.",
    twilioSayLang: "ml-IN",
    deepgramCode: "ml",
    greetingTemplate: (owner) =>
      `നമസ്കാരം! ${owner} ഇപ്പോൾ തിരക്കിലാണ് അല്ലെങ്കിൽ കോൾ എടുക്കാൻ കഴിയുന്നില്ല. ഞാൻ അവരുടെ പേഴ്സണൽ അസിസ്റ്റന്റാണ്. എനിക്ക് എങ്ങനെ സഹായിക്കാം, അല്ലെങ്കിൽ എന്തെങ്കിലും സന്ദേശം രേഖപ്പെടുത്തണോ?`,
    wrapUpPhrase:
      "ഈ കോളിന്റെ സമയം ഏകദേശം അവസാനിക്കാറായി, ദയവായി അവസാന വിവരങ്ങൾ വേഗം പറയൂ.",
    goodbyePhrase:
      "വിളിച്ചതിന് നന്ദി. നിങ്ങളുടെ സന്ദേശം ഞാൻ രേഖപ്പെടുത്തിയിട്ടുണ്ട്. നമസ്കാരം.",
  },
];

export const DEFAULT_LANGUAGE: LanguageOption = SUPPORTED_LANGUAGES[0];

export function getLanguageByDigit(digit: string | undefined): LanguageOption {
  if (!digit) return DEFAULT_LANGUAGE;
  return SUPPORTED_LANGUAGES.find((lang) => lang.digit === digit.trim()) ?? DEFAULT_LANGUAGE;
}

export function getLanguageByCode(code: string | undefined): LanguageOption {
  if (!code) return DEFAULT_LANGUAGE;
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) ?? DEFAULT_LANGUAGE;
}
