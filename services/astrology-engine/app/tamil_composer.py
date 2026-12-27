"""Layer 5 & 6: Causal Tamil Astrological Discourse Realizer & Factual/Safety Validator.

100% Self-Owned deterministic Tamil + English prediction composer.
Translates verified Parashari Rules Engine structured factors into natural,
respectful, non-repetitive, astrologer-grade Tamil and English interpretations.

Optional external AI polishing adapter is strictly DISABLED by default
(`AI_POLISH_ENABLED=false`) and never allowed to invent astronomical positions.
"""

from __future__ import annotations

import hashlib
import os
from typing import Dict, List, Tuple

from .constants import NAKSHATRAS, PLANET_NAMES, RASIS
from .rules_engine import DOMAINS

AI_POLISH_ENABLED = os.environ.get("AI_POLISH_ENABLED", "false").lower() == "true"

TRADITIONAL_DISCLAIMER = {
    "ta": "இந்தப் பலன்கள் பாரம்பரிய திருக்கணித ஜோதிட விதிகளின் அடிப்படையிலான வழிகாட்டுதலாகும்; முக்கிய வாழ்வியல் முடிவுகளுக்கு சுயவிவேகத்தையும் பயன்படுத்துவது நலம்.",
    "en": "These interpretations represent traditional Vedic astrological guidance derived from sidereal planetary transits and are not scientific certainties.",
}

FORBIDDEN_PHRASES = [
    "மரணம்", "உயிரிழப்பு", "நிச்சயம் விவாகரத்து", "கட்டாயம் நோய்", "உறுதியாக லாட்டரி",
    "guaranteed death", "guaranteed divorce", "certain death", "100% guaranteed wealth",
]

# Rasi-specific classical temperament cues (Fire/Earth/Air/Water + Rasi identity)
RASI_TEMPERAMENT: Dict[int, Dict[str, str]] = {
    1: {"ta": "துடிப்பான செயல்வேகமும் தன்னம்பிக்கையும் கொண்ட மேஷ ராசியினருக்கு", "en": "For action-oriented Mesham natives"},
    2: {"ta": "நிதானமும் நிலைத்தன்மையும் கொண்ட ரிஷப ராசியினருக்கு", "en": "For steady and resourceful Rishabam natives"},
    3: {"ta": "நுண்ணறிவும் பேச்சாற்றலும் மிக்க மிதுன ராசியினருக்கு", "en": "For communicative and analytical Mithunam natives"},
    4: {"ta": "உணர்வுப்பூர்வமும் குடும்பப் பாசமும் கொண்ட கடக ராசியினருக்கு", "en": "For intuitive and family-centered Kadagam natives"},
    5: {"ta": "தலைமைப் பண்பும் சுயமரியாதையும் கொண்ட சிம்ம ராசியினருக்கு", "en": "For leadership-driven Simmam natives"},
    6: {"ta": "துல்லியமான திட்டமிடலும் பகுப்பாய்வும் கொண்ட கன்னி ராசியினருக்கு", "en": "For detail-focused Kanni natives"},
    7: {"ta": "சமநிலையும் இணக்கமான அணுகுமுறையும் கொண்ட துலாம் ராசியினருக்கு", "en": "For diplomacy-minded Thulam natives"},
    8: {"ta": "ஆழ்ந்த மன உறுதியும் விடாமுயற்சியும் கொண்ட விருச்சிக ராசியினருக்கு", "en": "For determined and perceptive Viruchigam natives"},
    9: {"ta": "தொலைநோக்குப் பார்வையும் தர்ம சிந்தனையும் கொண்ட தனுசு ராசியினருக்கு", "en": "For forward-looking Dhanusu natives"},
    10: {"ta": "கடின உழைப்பும் பொறுப்புணர்வும் கொண்ட மகர ராசியினருக்கு", "en": "For disciplined and goal-oriented Magaram natives"},
    11: {"ta": "புதுமைச் சிந்தனையும் சமூகப் பார்வையும் கொண்ட கும்ப ராசியினருக்கு", "en": "For inventive and independent Kumbam natives"},
    12: {"ta": "ஆன்மீக உணர்வும் கற்பனை வளமும் கொண்ட மீன ராசியினருக்கு", "en": "For compassionate and reflective Meenam natives"},
}

# House semantic meanings in Tamil & English for causal attribution
def _ordinal_en(n: int) -> str:
    if 11 <= (n % 100) <= 13:
        return f"{n}th"
    return f"{n}{ {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th') }"


HOUSE_MEANING_TA: Dict[int, str] = {
    1: "ஜென்ம ஸ்தானத்தில்",
    2: "தன–குடும்ப ஸ்தானமான 2-ஆம் இடத்தில்",
    3: "தைரிய–முயற்சி ஸ்தானமான 3-ஆம் இடத்தில்",
    4: "சுக–வீடு ஸ்தானமான 4-ஆம் இடத்தில்",
    5: "பூர்வ புண்ணிய–புத்தி ஸ்தானமான 5-ஆம் இடத்தில்",
    6: "வெற்றி–சேவை ஸ்தானமான 6-ஆம் இடத்தில்",
    7: "களத்திர–கூட்டாண்மை ஸ்தானமான 7-ஆம் இடத்தில்",
    8: "அஷ்டம ஸ்தானமான 8-ஆம் இடத்தில்",
    9: "பாக்கிய ஸ்தானமான 9-ஆம் இடத்தில்",
    10: "தொழில்–கர்ம ஸ்தானமான 10-ஆம் இடத்தில்",
    11: "லாப ஸ்தானமான 11-ஆம் இடத்தில்",
    12: "விரய–பயண ஸ்தானமான 12-ஆம் இடத்தில்",
}

HOUSE_MEANING_EN: Dict[int, str] = {
    1: "the 1st house (Self)",
    2: "the 2nd house (Finance & Speech)",
    3: "the 3rd house (Effort & Courage)",
    4: "the 4th house (Home & Peace)",
    5: "the 5th house (Intellect & Creativity)",
    6: "the 6th house (Work & Resolution)",
    7: "the 7th house (Partnerships)",
    8: "the 8th house (Transformation & Caution)",
    9: "the 9th house (Fortune & Guidance)",
    10: "the 10th house (Career & Status)",
    11: "the 11th house (Gains & Networks)",
    12: "the 12th house (Expenses & Distant Travel)",
}

# Multi-variant Tamil & English domain interpretation ontology keyed by (domain, polarity_band)
# Each list has 4 distinct natural variants selected deterministically by entity + planet + house + date!
DOMAIN_INTERPRETATIONS: Dict[str, Dict[str, List[Tuple[str, str]]]] = {
    "career": {
        "STRONG_FAVORABLE": [
            ("பணியிடத்தில் உங்கள் திறமைக்கு உரிய அங்கீகாரம் கிடைக்கும்; மேலதிகாரிகளின் நம்பிக்கை வலுப்படும்.", "Your capability earns clear recognition at work, strengthening trust with senior leaders."),
            ("நீண்ட நாட்களாக நிலுவையில் இருந்த அலுவலகப் பொறுப்புகள் வெற்றிகரமாக நிறைவேறும்; புதிய வாய்ப்புகள் தெளிவாகத் தோன்றும்.", "Pending workplace responsibilities conclude smoothly, opening constructive career prospects."),
            ("சக பணியாளர்களின் முழு ஒத்துழைப்புடன் முக்கிய இலக்குகளை நேரத்திற்கு முன்பே அடைவீர்கள்.", "Strong teamwork helps you meet important professional milestones ahead of schedule."),
            ("தொழில்முறை முன்னேற்றத்திற்கான ஆக்கப்பூர்வமான ஆலோசனைகளும் புதிய பொறுப்புகளும் கைகூடும்.", "Constructive career discussions and meaningful new responsibilities align well."),
        ],
        "MODERATE_FAVORABLE": [
            ("பணியிடச் சூழல் சீராக இருக்கும்; திட்டமிட்டபடி அன்றாடப் பணிகளை முடிப்பது மனநிறைவு தரும்.", "Workplace momentum remains steady, and structured execution brings quiet satisfaction."),
            ("முயற்சிக்கு ஏற்ற முன்னேற்றம் காணப்படும்; அனுபவம் மிக்கவர்களின் ஆலோசனை உதவும்.", "Progress matches consistent effort, and advice from experienced colleagues proves helpful."),
            ("அலுவலகப் பணிகளில் தெளிவான கவனம் செலுத்துவதால் நல்ல மதிப்பு உருவாகும்.", "Focused attention on core deliverables steadily builds professional goodwill."),
            ("சிறிய சவால்கள் இருந்தாலும் பொறுமையான அணுகுமுறையால் பணிகள் சுமூகமாக நகரும்.", "Minor hurdles resolve easily through calm, methodical follow-through."),
        ],
        "MIXED_BALANCED": [
            ("பணிச்சுமை சற்று அதிகரித்தாலும், முன்னுரிமை அடிப்படையில் செயல்பட்டால் நல்ல பலன் கிடைக்கும்.", "Workload may rise slightly, yet prioritizing key tasks produces balanced outcomes."),
            ("புதிய மாற்றங்களை உடனடியாக ஏற்காமல் விவரங்களை ஆய்ந்து முடிவெடுப்பது புத்திசாலித்தனம்.", "Reviewing details carefully before embracing sudden workplace shifts is advisable."),
            ("அலுவலக விவாதங்களில் மென்மையான அணுகுமுறை தேவையற்ற கருத்து வேறுபாடுகளைத் தவிர்க்கும்.", "Measured communication in workplace meetings keeps collaboration harmonious."),
            ("தற்போதைய பணிகளை வலுப்படுத்துவதில் கவனம் செலுத்துவது எதிர்கால வளர்ச்சிக்கு அடித்தளமிடும்.", "Consolidating current responsibilities lays solid groundwork for upcoming growth."),
        ],
        "CAUTIOUS": [
            ("பணியிடத்தில் அவசர முடிவுகளையும் தேவையற்ற வாக்குவாதங்களையும் தவிர்ப்பது அவசியம்.", "Avoid hasty decisions or unnecessary workplace debates; steady discipline protects your standing."),
            ("முக்கிய ஆவணங்கள் மற்றும் மின்னஞ்சல்களை அனுப்பும் முன் இருமுறை சரிபார்ப்பது நலம் தரும்.", "Double-checking critical documents and commitments helps prevent avoidable delays."),
            ("எதிர்பார்த்த அங்கீகாரம் சற்று தாமதமாகலாம்; நிதானமும் தொடர் உழைப்பும் பலன் தரும்.", "Recognition may arrive slightly later than expected; calm persistence remains your best asset."),
            ("பணி மாற்றம் குறித்த பெரிய முடிவுகளை அவசரப்படாமல் ஒத்திவைத்து ஆராய்வது சிறந்தது.", "Pause and evaluate carefully before committing to major job-change decisions."),
        ],
        "CHALLENGING": [
            ("பணியிட அழுத்தத்தை அமைதியாகக் கையாள்வது முக்கியம்; வழக்கமான கடமைகளில் மட்டும் கவனம் செலுத்துங்கள்.", "Handle workplace pressure calmly and focus on routine, essential duties without overcommitting."),
            ("உயரதிகாரிகளுடன் கருத்து மோதல் ஏற்படாமல் பொறுமை காப்பது இன்றியமையாதது.", "Patience and diplomacy with superiors prevent minor friction from escalating."),
            ("புதிய தொழில் முயற்சிகளைத் தொடங்குவதை விட நிலுவைப் பணிகளைச் சீரமைப்பதே பாதுகாப்பு தரும்.", "Refining existing tasks rather than initiating high-risk workplace moves offers better stability."),
            ("அலுவலக ரகசியங்கள் மற்றும் காலக்கெடுக்களில் கூடுதல் விழிப்புணர்வுடன் செயல்படுங்கள்.", "Maintain extra attentiveness to deadlines and professional boundaries."),
        ],
    },
    "business": {
        "STRONG_FAVORABLE": [
            ("வியாபாரத்தில் வாடிக்கையாளர் வரத்தும் விற்பனை வளர்ச்சியும் திருப்திகரமாக உயரும்.", "Customer engagement and commercial turnover strengthen encouragingly."),
            ("புதிய வணிகத் தொடர்புகள் மற்றும் விரிவாக்கத் திட்டங்களுக்கு சாதகமான சூழல் நிலவுகிறது.", "Conditions support productive trade partnerships and well-planned expansion."),
            ("தொழில் முயற்சிகளில் தெளிவான லாப வாய்ப்பும் சந்தை மதிப்பும் அதிகரிக்கும்.", "Clear commercial viability and market credibility improve across business operations."),
            ("கூட்டுத் தொழிலில் ஒருமித்த கருத்தும் ஆக்கப்பூர்வமான ஒப்பந்தங்களும் உருவாகும்.", "Shared vision among business partners facilitates mutually beneficial agreements."),
        ],
        "MODERATE_FAVORABLE": [
            ("வணிக நடவடிக்கைகளில் சீரான ஓட்டம் இருக்கும்; வாடிக்கையாளர் சேவையில் கவனம் தருவது வளர்ச்சி தரும்.", "Trade flows steadily; attentiveness to client service nurtures repeat business."),
            ("சிறிய அளவிலான முதலீடுகள் மற்றும் சரக்கு மேலாண்மை சாதகமாக அமையும்.", "Measured operational investments and inventory management yield dependable results."),
            ("பழைய வாடிக்கையாளர்களின் தொடர்பு மூலம் புதிய வணிக வாய்ப்பு கிடைக்கக்கூடும்.", "Reconnecting with existing clients can bring reliable commercial enquiries."),
            ("வணிகத் திட்டங்களை படிப்படியாகச் செயல்படுத்துவது பாதுகாப்பான முன்னேற்றம் தரும்.", "Step-by-step execution keeps business momentum steady and low-risk."),
        ],
        "MIXED_BALANCED": [
            ("வியாபாரத்தில் வரவும் செலவும் சமநிலையில் இருக்கும்; கடன் கொடுக்கல் வாங்கலில் நிதானம் தேவை.", "Revenue and overheads stay balanced; exercise discipline in extending trade credit."),
            ("புதிய ஒப்பந்தங்களில் விதிமுறைகளை முழுமையாகப் படித்து கையெழுத்திடுவது சிறந்தது.", "Read contract terms thoroughly before finalizing new commercial commitments."),
            ("சந்தைப் போட்டியைச் சமாளிக்கத் தரத்திலும் நேர மேலாண்மையிலும் கூடுதல் கவனம் செலுத்துங்கள்.", "Focus on quality and timely delivery to navigate competitive market conditions."),
            ("பங்குதாரர்களுடன் வெளிப்படையான உரையாடல் குழப்பங்களைத் தவிர்க்க உதவும்.", "Transparent communication with partners prevents misunderstandings."),
        ],
        "CAUTIOUS": [
            ("பெரிய அளவிலான புதிய முதலீடுகளை அவசரப்படாமல் நன்கு ஆலோசித்து மேற்கொள்ளுங்கள்.", "Defer large speculative business investments until terms and cash flow are verified."),
            ("கூட்டுத் தொழில் விவகாரங்களில் கணக்கு வழக்குகளைத் தெளிவாகப் பராமரிப்பது அவசியம்.", "Maintain crystal-clear accounting and written terms in partnership dealings."),
            ("வாடிக்கையாளர் எதிர்பார்ப்புகளில் தாமதம் ஏற்படாமல் முன்கூட்டியே திட்டமிடுவது நலம்.", "Proactive scheduling helps avoid delivery delays or client dissatisfaction."),
            ("வணிக ரீதியான முக்கிய வாக்குறுதிகளை அளிக்கும் முன் சாத்தியக்கூறுகளை ஆராயுங்கள்.", "Verify operational capacity carefully before making binding commercial promises."),
        ],
        "CHALLENGING": [
            ("அதிக ஆபத்துள்ள வியாபார முடிவுகளையும் உத்தரவாதமில்லாத கடன் பரிவர்த்தனைகளையும் தவிர்ப்பது நலம்.", "Avoid high-risk commercial bets and unsecured credit transactions during this window."),
            ("வணிகச் செலவுகளைக் கட்டுப்படுத்தி, இருக்கும் வாடிக்கையாளர்களைத் தக்கவைப்பதில் கவனம் செலுத்துங்கள்.", "Prioritize cost control and retaining existing clients over aggressive expansion."),
            ("ஒப்பந்தங்கள் மற்றும் சட்டப்பூர்வ ஆவணங்களில் நிபுணர் ஆலோசனையைப் பெறுவது பாதுகாப்பு தரும்.", "Seek professional verification on legal or financial agreements before signing."),
            ("வணிக அழுத்தத்தை நிதானமாகக் கையாள்வது நீண்டகால நற்பெயரைப் பாதுகாக்கும்.", "Calm stewardship under commercial pressure protects long-term reputation."),
        ],
    },
    "finance": {
        "STRONG_FAVORABLE": [
            ("பணவரவு சீராக உயரும்; சேமிப்பு மற்றும் பாதுகாப்பான முதலீடுகளை விரிவுபடுத்த நல்ல சூழல் உள்ளது.", "Cash flow strengthens steadily, creating room to build savings and prudent investments."),
            ("வரவேண்டிய நிலுவைத் தொகைகள் கைக்கு வருவதற்கான சாதகமான அறிகுறிகள் தென்படும்.", "Favorable signals appear for recovering pending dues or maturing returns."),
            ("குடும்பத்தின் பொருளாதாரத் தேவைகள் தடையின்றி நிறைவேறி மனநிம்மதி உண்டாகும்.", "Household financial needs are met comfortably, fostering peace of mind."),
            ("நிதித் திட்டமிடல் தெளிவாக அமையும்; ஆக்கப்பூர்வமான சொத்து சேர்க்கை குறித்து சிந்திக்கலாம்.", "Financial planning gains clarity, supporting long-term asset building."),
        ],
        "MODERATE_FAVORABLE": [
            ("பொருளாதார நிலை நிலையாக இருக்கும்; திட்டமிட்ட வரவு செலவு மன அமைதி தரும்.", "Finances remain stable when guided by disciplined budgeting."),
            ("அன்றாடத் தேவைகளுக்கான பணப்புழக்கம் தடையின்றி இருக்கும்; சிறிய சேமிப்பு உயரும்.", "Everyday liquidity stays comfortable with modest room for steady savings."),
            ("தேவையான செலவுகளை மட்டும் முன்னுரிமைப்படுத்துவதால் நிதி சமநிலை வலுப்படும்.", "Prioritizing essential expenses reinforces healthy financial balance."),
            ("நீண்டகால நிதி இலக்குகளை மறுஆய்வு செய்து சீரமைக்க உகந்த நேரமாகும்.", "A good window to review and organize long-term savings goals."),
        ],
        "MIXED_BALANCED": [
            ("வருமானம் சீராக இருந்தாலும், எதிர்பாராத செலவுகளுக்குச் சிறிய கையிருப்பு வைத்திருப்பது நல்லது.", "While income stays steady, keeping a modest buffer for unplanned expenses is wise."),
            ("பணப் பரிவர்த்தனைகளில் ரசீதுகளையும் கணக்குகளையும் முறையாகச் சரிபார்ப்பது அவசியம்.", "Verify receipts and account balances carefully during financial transactions."),
            ("ஆடம்பரச் செலவுகளைக் குறைத்து அத்தியாவசியத் தேவைகளில் கவனம் செலுத்துவது பலன் தரும்.", "Trimming discretionary spending preserves comfortable cash flow."),
            ("கடன் வாங்குதல் அல்லது பிறருக்கு ஜாமீன் கையெழுத்திடுதல் ஆகியவற்றில் நிதானம் காக்கவும்.", "Exercise caution before taking new loans or acting as a financial guarantor."),
        ],
        "CAUTIOUS": [
            ("செலவுகள் சற்று அதிகரிக்கக்கூடும்; அவசர கொள்முதல் மற்றும் ஊக முதலீடுகளைத் தவிர்க்கவும்.", "Outflows may rise; avoid impulse purchases and speculative investments."),
            ("பண வரவு சற்று தாமதமாக வாய்ப்புள்ளதால் மாதாந்திர பட்ஜெட்டை இறுக்கமாகப் பின்பற்றுங்கள்.", "Inflows could be slightly delayed, making disciplined budgeting especially helpful."),
            ("அதிக லாபம் தருவதாகக் கூறும் உறுதிப்படுத்தப்படாத திட்டங்களை நம்பாமல் இருப்பது பாதுகாப்பு.", "Steer clear of unverified schemes promising quick or unrealistic returns."),
            ("குடும்பச் செலவுகளை முன்கூட்டியே பட்டியலிட்டு கட்டுப்படுத்துவது நிதி அழுத்தத்தைக் குறைக்கும்.", "Listing upcoming household expenses in advance keeps financial stress low."),
        ],
        "CHALLENGING": [
            ("நிதி விஷயங்களில் மிகுந்த கவனமும் சிக்கனமும் அவசியம்; பெரிய செலவுகளைத் தள்ளிப்போடுங்கள்.", "Exercise strict financial prudence and postpone non-urgent large expenditures."),
            ("கடன் பரிவர்த்தனை மற்றும் பங்குச் சந்தை அபாயங்களைத் தவிர்த்துப் பாதுகாப்பான சேமிப்பைக் காக்கவும்.", "Protect existing reserves by avoiding high-risk speculation and unnecessary debt."),
            ("பணம் சம்பந்தப்பட்ட வாக்குவாதங்கள் மற்றும் அவசர முதலீடுகளில் இருந்து விலகியிருப்பது நலம்.", "Steer clear of money disputes and hurried investment commitments."),
            ("அத்தியாவசியத் தேவைகளுக்கு மட்டும் செலவழித்து நிதி நிலைத்தன்மையைப் பேணுங்கள்.", "Stick strictly to essential spending to preserve financial steadiness."),
        ],
    },
    "family": {
        "STRONG_FAVORABLE": [
            ("குடும்பத்தில் மகிழ்ச்சியும் ஒற்றுமையும் நிறைந்திருக்கும்; சுப நிகழ்வுகள் குறித்த பேச்சுகள் இனிதாக நகரும்.", "Warmth and harmony prevail at home, with pleasant discussions around family milestones."),
            ("பெற்றோர் மற்றும் பெரியவர்களின் ஆசிர்வாதமும் ஆதரவும் மனதிற்குப் பெரிய பலம் சேர்க்கும்.", "Blessings and supportive guidance from elders bring heartfelt reassurance."),
            ("உறவினர்களின் வருகை அல்லது இனிமையான சந்திப்பு இல்லத்தில் உற்சாகத்தை அதிகரிக்கும்.", "Warm family gatherings or welcome news from relatives brighten the household."),
            ("குடும்பப் பொறுப்புகளை அனைவரும் பகிர்ந்து கொள்வதால் மனநிறைவு உண்டாகும்.", "Shared responsibility among family members strengthens domestic peace."),
        ],
        "MODERATE_FAVORABLE": [
            ("இல்லறச் சூழல் அமைதியாக இருக்கும்; குடும்பத்தினருடன் நேரம் செலவிடுவது மனமகிழ்ச்சி தரும்.", "Home life remains peaceful; quality time with loved ones refreshes the spirit."),
            ("வீட்டுத் தேவைகள் மற்றும் குடும்பக் கடமைகள் சுமூகமாக நிறைவேறும்.", "Household responsibilities and everyday domestic plans proceed smoothly."),
            ("சகோதர சகோதரிகள் மற்றும் உறவினர்களுடன் இணக்கமான தொடர்பு நீடிக்கும்.", "Cordial understanding continues with siblings and extended family."),
            ("சிறிய குடும்ப ஆலோசனைகள் நல்ல தீர்வுகளை நோக்கி நகரும்.", "Thoughtful family conversations move toward practical, mutually agreeable solutions."),
        ],
        "MIXED_BALANCED": [
            ("குடும்ப விவகாரங்களில் அனைவரின் கருத்துகளையும் பொறுமையாகக் கேட்பது நல்லிணக்கத்தைக் காக்கும்.", "Listening patiently to every family member's perspective preserves domestic harmony."),
            ("வேலை அழுத்தத்தை வீட்டிற்குள் கொண்டு வராமல் இருப்பது குடும்ப அமைதியை வலுப்படுத்தும்.", "Keeping work stress separate from home conversations safeguards peace."),
            ("சிறிய கருத்து வேறுபாடுகள் தோன்றினாலும் அன்பான அணுகுமுறையால் விரைவில் தீரும்.", "Minor household differences resolve quickly with gentle understanding."),
            ("வீட்டுப் பராமரிப்பு அல்லது பெரியவர்களின் தேவைகளுக்குச் சற்று கூடுதல் நேரம் ஒதுக்க நேரிடும்.", "Setting aside extra time for elders or household upkeep brings quiet goodwill."),
        ],
        "CAUTIOUS": [
            ("குடும்ப உரையாடல்களில் கடுமையான சொற்களைத் தவிர்த்து மென்மையாகப் பேசுவது அவசியம்.", "Choose gentle words in family conversations to avoid unnecessary hurt feelings."),
            ("பழைய மனக்கசப்புகளை மீண்டும் கிளறாமல் நிகழ்கால ஒற்றுமையில் கவனம் செலுத்துங்கள்.", "Avoid revisiting old grievances and focus on present harmony."),
            ("குடும்பப் பெரியவர்களின் உடல்நலம் மற்றும் வசதியில் சற்று கூடுதல் அக்கறை காட்டுங்கள்.", "Pay attentive care to the comfort and wellbeing of elder family members."),
            ("முக்கிய குடும்ப முடிவுகளை அவசரப்படாமல் அனைவருடனும் கலந்து ஆலோசித்து எடுக்கவும்.", "Consult loved ones calmly rather than making unilateral household decisions."),
        ],
        "CHALLENGING": [
            ("வீட்டில் உணர்ச்சிவசப்படாமல் அமைதி காப்பது சிறிய பிரச்சினைகள் பெரிதாகாமல் தடுக்கும்.", "Staying calm and avoiding emotional reactions prevents minor domestic tensions from growing."),
            ("உறவினர்களுக்கிடையேயான விவகாரங்களில் நடுநிலையுடன் நடந்து கொள்வது நல்லது.", "Maintaining neutrality in extended-family disagreements preserves your peace."),
            ("பொறுமையும் விட்டுக்கொடுக்கும் மனப்பான்மையும் குடும்ப ஒற்றுமையைப் பாதுகாக்கும்.", "Patience and a spirit of accommodation protect household unity."),
            ("முக்கிய வீட்டு விவாதங்களை மன அமைதி நிலவும் வேறொரு நேரத்திற்குத் தள்ளிப்போடுவது நலம்.", "Postpone sensitive family debates until everyone is calm and rested."),
        ],
    },
    "marriage": {
        "STRONG_FAVORABLE": [
            ("திருமண வாழ்க்கையில் அன்பும் புரிதலும் வலுப்படும்; வரன் தேடுவோருக்கு சாதகமான தகவல் கிடைக்க வாய்ப்புள்ளது.", "Affection and mutual understanding deepen in marriage; those seeking alliances may hear encouraging responses."),
            ("வாழ்க்கைத் துணையுடன் இனிமையான உரையாடலும் எதிர்காலத் திட்டமிடலும் மகிழ்ச்சி தரும்.", "Heartfelt conversations and shared planning with your spouse foster closeness."),
            ("சுபகாரிய மற்றும் திருமணப் பேச்சுவார்த்தைகள் பெரியவர்களின் ஆதரவுடன் முன்னேறும்.", "Marriage talks and auspicious discussions progress smoothly with elders' support."),
            ("தம்பதியருக்கிடையே நம்பிக்கையும் பரஸ்பர மரியாதையும் மேலும் அதிகரிக்கும்.", "Mutual trust and appreciation between spouses grow stronger."),
        ],
        "MODERATE_FAVORABLE": [
            ("தம்பதியருக்கிடையே இணக்கமான சூழல் நிலவும்; சிறிய அக்கறை பெரிய மகிழ்ச்சி தரும்.", "Marital atmosphere stays harmonious; small gestures of care mean a great deal."),
            ("திருமண முயற்சிகளில் நிதானமான முன்னேற்றம் காணப்படும்; அவசரப்படாமல் தேர்வை ஆராயுங்கள்.", "Steady progress appears in marriage enquiries; evaluate options thoughtfully."),
            ("வாழ்க்கைத் துணையின் ஆலோசனை குடும்ப முடிவுகளில் உதவிகரமாக இருக்கும்.", "Your partner's perspective proves constructive in household decisions."),
            ("இல்லறப் பொறுப்புகளை இணைந்து கையாள்வது மனநிறைவைத் தரும்.", "Sharing domestic commitments together deepens mutual comfort."),
        ],
        "MIXED_BALANCED": [
            ("வாழ்க்கைத் துணையுடன் வெளிப்படையான, பொறுமையான உரையாடல் புரிதலை மேம்படுத்தும்.", "Open, patient dialogue with your spouse clears minor misunderstandings."),
            ("திருமணப் பேச்சுவார்த்தைகளில் விவரங்களை முழுமையாகச் சரிபார்த்து அடுத்த கட்டத்திற்குச் செல்லுங்கள்.", "Verify compatibility and practical details thoroughly before advancing alliance talks."),
            ("பணிச்சுமையால் துணையுடன் நேரம் செலவிடுவது குறையாமல் பார்த்துக்கொள்வது நல்லது.", "Ensure busy schedules do not crowd out meaningful time with your spouse."),
            ("எதிர்பார்ப்புகளை அமைதியாகப் பகிர்ந்து கொள்வது இல்லற இணக்கத்தைக் காக்கும்.", "Sharing expectations gently keeps marital balance steady."),
        ],
        "CAUTIOUS": [
            ("வாழ்க்கைத் துணையுடன் வீண் விவாதங்களைத் தவிர்த்து விட்டுக்கொடுக்கும் மனநிலையைப் பின்பற்றுங்கள்.", "Avoid unnecessary arguments with your spouse; patience preserves warmth."),
            ("திருமண நிச்சயம் போன்ற முக்கிய முடிவுகளை அவசரப்படாமல் நிதானமாக ஆராய்ந்து எடுப்பது நலம்.", "Take time to evaluate major marital commitments without rushing."),
            ("மூன்றாம் நபர் தலையீட்டை இல்லற விவகாரங்களில் அனுமதிக்காமல் இருப்பது நல்லது.", "Keep marital discussions private and avoid outside interference."),
            ("துணையின் உணர்வுகளுக்கு மதிப்பளித்து அமைதியாகக் கேட்பது மன அமைதி தரும்.", "Listening empathetically to your partner's feelings eases tension."),
        ],
        "CHALLENGING": [
            ("தம்பதியருக்கிடையே உணர்ச்சிவசப்பட்ட பேச்சுகளைத் தவிர்த்து அமைதியையும் பொறுமையையும் பேணுங்கள்.", "Avoid heated exchanges with your spouse; calm restraint safeguards harmony."),
            ("திருமண முடிவுகள் அல்லது முக்கிய உறவு மாற்றங்களை இந்தக் கட்டத்தில் ஒத்திவைத்து சிந்திப்பது சிறந்தது.", "Defer critical marital decisions until planetary tensions soften."),
            ("சிறிய விஷயங்களைப் பெரிதுபடுத்தாமல் அன்பும் நிதானமும் காப்பது நல்ல பலன் தரும்.", "Refusing to magnify minor irritations protects mutual respect."),
            ("துணையின் உடல்நலம் மற்றும் மனஅமைதியில் கூடுதல் அக்கறை செலுத்துங்கள்.", "Show extra care for your spouse's wellbeing and emotional comfort."),
        ],
    },
    "relationships": {
        "STRONG_FAVORABLE": [
            ("நண்பர்கள் மற்றும் சமூகத் தொடர்புகளில் நம்பிக்கையும் இனிமையான ஒத்துழைப்பும் பெருகும்.", "Friendships and social circles offer genuine warmth and supportive collaboration."),
            ("புதிய அறிமுகங்கள் ஆக்கப்பூர்வமான வழிகாட்டுதலையும் நல்ல நட்பையும் கொண்டு வரலாம்.", "New acquaintances can bring constructive ideas and lasting goodwill."),
            ("மனதிற்கு நெருக்கமானவர்களுடன் கருத்துப் பரிமாற்றம் தெளிவாகவும் இனிதாகவும் அமையும்.", "Conversations with close companions feel open, reassuring, and sincere."),
            ("பழைய நண்பர்களுடனான தொடர்பு மீண்டும் புதுப்பிக்கப்பட்டு மகிழ்ச்சி தரும்.", "Reconnecting with old friends brings pleasant nostalgia and encouragement."),
        ],
        "MODERATE_FAVORABLE": [
            ("உறவுகளில் மரியாதையும் நல்லிணக்கமும் சீராகப் பேணப்படும்.", "Mutual respect and steady goodwill characterize your interpersonal ties."),
            ("நண்பர்களின் ஆலோசனை சில குழப்பங்களைத் தெளிவுபடுத்த உதவும்.", "A trusted friend's perspective helps clarify practical choices."),
            ("சமூக நிகழ்வுகளில் அமைதியான பங்கேற்பு நல்ல அறிமுகங்களைத் தரும்.", "Measured participation in social settings builds positive rapport."),
            ("நேர்மையான அணுகுமுறை நெருங்கிய உறவுகளில் நம்பிக்கையை அதிகரிக்கும்.", "Sincere communication steadily deepens trust in close relationships."),
        ],
        "MIXED_BALANCED": [
            ("பிறரின் கருத்துகளை உடனடியாக விமர்சிக்காமல் புரிந்துகொள்வது உறவுகளை வலுப்படுத்தும்.", "Understanding others' viewpoints before reacting strengthens relationships."),
            ("நட்பு வட்டத்தில் வாக்குறுதி அளிக்கும் முன் நிறைவேற்றும் திறனை உறுதிசெய்யுங்கள்.", "Ensure you can comfortably fulfill social commitments before making promises."),
            ("தவறான புரிதல்கள் ஏற்படாமல் தெளிவான பேச்சு உதவும்.", "Clear, calm communication prevents avoidable misunderstandings."),
            ("நெருங்கியவர்களுடன் தனிப்பட்ட எல்லைகளை மதிப்பது ஆரோக்கியமான உறவைக் காக்கும்.", "Respecting personal boundaries keeps close relationships healthy."),
        ],
        "CAUTIOUS": [
            ("நட்பு மற்றும் உறவுகளில் உணர்ச்சிவசப்பட்ட எதிர்வினைகளைத் தவிர்ப்பது நல்லது.", "Avoid impulsive emotional reactions in friendships and close ties."),
            ("புதிய அறிமுகங்களிடம் தனிப்பட்ட ரகசியங்களை அவசரப்பட்டுப் பகிர்ந்து கொள்ள வேண்டாம்.", "Hold back from sharing confidential personal matters too quickly with new acquaintances."),
            ("வதந்திகள் மற்றும் தவறான தகவல்களை நம்பாமல் நேரடியாகப் பேசித் தெளிவு பெறுங்கள்.", "Verify facts directly rather than reacting to hearsay or assumptions."),
            ("மனவேறுபாடு உள்ள நபர்களுடன் அமைதியான இடைவெளி பேணுவது மனநிம்மதி தரும்.", "Maintaining respectful distance from tense interactions protects peace of mind."),
        ],
        "CHALLENGING": [
            ("உறவுகளில் வாக்குவாதத்தைத் தவிர்த்து மௌனமும் பொறுமையும் காப்பதே சிறந்தது.", "Quiet patience and avoiding confrontations safeguard important relationships."),
            ("தவறான புரிதல்கள் எளிதில் ஏற்பட வாய்ப்புள்ளதால் சொற்களில் மிகுந்த கவனம் தேவை.", "Choose words carefully, as messages can be easily misconstrued."),
            ("பிறரின் விவகாரங்களில் தலையிடாமல் உங்கள் அமைதியில் கவனம் செலுத்துங்கள்.", "Stay out of others' disputes to protect your emotional equilibrium."),
            ("நம்பிக்கைக்குரிய ஒருசிலருடன் மட்டும் முக்கிய விஷயங்களைப் பகிர்வது பாதுகாப்பு தரும்.", "Confide important thoughts only in your most trusted circle."),
        ],
    },
    "education": {
        "STRONG_FAVORABLE": [
            ("மாணவர்களுக்குப் படிப்பில் கூர்மையான கவனமும் சிறந்த நினைவாற்றலும் கைகூடும்; போட்டித் தேர்வுகளுக்கு உகந்த காலம்.", "Students experience sharp focus and strong retention, supporting exams and competitive preparation."),
            ("புதிய திறன்கள், தொழில்நுட்பம் அல்லது ஆராய்ச்சிப் படிப்புகளில் ஆக்கப்பூர்வமான முன்னேற்றம் ஏற்படும்.", "Meaningful progress shines in new skills, technical subjects, and academic research."),
            ("ஆசிரியர்கள் மற்றும் வழிகாட்டிகளின் பாராட்டும் சரியான நெறிப்படுத்தலும் கிடைக்கும்.", "Encouragement and timely guidance from mentors boost academic confidence."),
            ("உயர்கல்வி மற்றும் கல்வி உதவித்தொகை முயற்சிகளுக்கு சாதகமான அறிகுறிகள் தோன்றும்.", "Higher-education plans and academic applications show encouraging momentum."),
        ],
        "MODERATE_FAVORABLE": [
            ("படிப்பில் சீரான ஒழுங்கும் தினசரி பயிற்சியும் நல்ல மதிப்பெண்களுக்கு வழிவகுக்கும்.", "Consistent study routines and daily revision build dependable academic results."),
            ("கடினமான பாடங்களைப் பகுப்பாய்வு செய்து புரிந்துகொள்ள நல்ல மனத்தெளிவு இருக்கும்.", "Clear analytical focus helps untangle complex subjects step by step."),
            ("குழுப் பயிற்சி மற்றும் விவாதங்கள் பாடப் புரிதலை மேம்படுத்தும்.", "Constructive study discussions deepen conceptual clarity."),
            ("கல்வித் திட்டங்களை முன்கூட்டியே அமைத்துப் பின்பற்றுவது சிறப்பான பலன் தரும்.", "Organizing study milestones ahead of deadlines brings steady success."),
        ],
        "MIXED_BALANCED": [
            ("கவனச்சிதறல்களைக் குறைத்து நேர அட்டவணைப்படி படிப்பது அவசியம்.", "Minimizing distractions and following a structured timetable keeps learning on track."),
            ("பழைய பாடங்களை மீண்டும் திருப்புதல் செய்வது தேர்வுத் தயார்நிலையை வலுப்படுத்தும்.", "Revising foundational topics strengthens readiness for upcoming assessments."),
            ("கல்வித் தேர்வுகளில் அவசரப்படாமல் வழிகாட்டிகளின் ஆலோசனையைப் பெறுவது நலம்.", "Seek mentor advice before rushing into major academic stream choices."),
            ("ஓய்வும் படிப்பும் சமநிலையில் இருக்கும்போது புரிதல் திறன் சிறப்பாக இருக்கும்.", "Balancing study hours with adequate rest sharpens comprehension."),
        ],
        "CAUTIOUS": [
            ("படிப்பில் சோர்வு அல்லது கவனக்குறைவு தோன்றலாம்; சிறிய இலக்குகளாகப் பிரித்துப் படியுங்கள்.", "Mental fatigue or distraction may surface; break study goals into small, manageable blocks."),
            ("தேர்வு எழுதுபவர்கள் கேள்விகளை அவசரப்படாமல் முழுமையாகப் படித்து விடையளிக்கவும்.", "Read exam prompts and assignments thoroughly to avoid careless slips."),
            ("சமூக வலைதளங்கள் மற்றும் தேவையற்ற கவனச்சிதறல்களைக் கட்டுப்படுத்துவது அவசியம்.", "Limit screen distractions to protect concentration during study sessions."),
            ("சந்தேகங்களை உடனுக்குடன் ஆசிரியர்களிடம் கேட்டுத் தெளிவுபடுத்துவது உதவும்.", "Clarify conceptual doubts promptly with teachers rather than postponing them."),
        ],
        "CHALLENGING": [
            ("கல்வியில் அழுத்தம் உணர்ந்தாலும் மனம் தளராமல் அடிப்படைப் பயிற்சிகளில் கவனம் செலுத்துங்கள்.", "Even if academic pressure feels heavy, calm focus on fundamentals brings steady recovery."),
            ("ஒரே நேரத்தில் பல புதிய பாடங்களைத் தொடங்காமல் ஏற்கனவே படித்தவற்றை உறுதிப்படுத்துங்கள்.", "Consolidate already studied material instead of overloading with brand-new topics."),
            ("போதுமான தூக்கமும் அமைதியான சூழலும் நினைவாற்றலைப் பாதுகாக்க உதவும்.", "Prioritize restful sleep and a quiet study environment to support memory."),
            ("கல்வி தொடர்பான முக்கிய முடிவுகளை நிதானமாக ஆலோசித்து எடுப்பது பாதுகாப்பு தரும்.", "Consult parents and mentors calmly before making major academic changes."),
        ],
    },
    "health": {
        "STRONG_FAVORABLE": [
            ("உடல் ஆரோக்கியமும் மன உற்சாகமும் நன்றாக இருக்கும்; சுறுசுறுப்பான அன்றாட நடைமுறை ஆற்றலைத் தரும்.", "Physical vitality and mental freshness remain strong, supporting an active routine."),
            ("வழக்கமான உடற்பயிற்சி, யோகா மற்றும் சத்தான உணவு ஆரோக்கியத்தை மேலும் வலுப்படுத்தும்.", "Regular exercise, yoga, and wholesome meals further bolster your wellbeing."),
            ("மன அமைதியும் தெளிவான சிந்தனையும் உடல் நலனைச் சீராகப் பேண உதவும்.", "Calm mindset and steady rest keep overall vitality balanced."),
            ("பழைய சோர்விலிருந்து விடுபட்டு புத்துணர்ச்சி உணரும் சூழல் நிலவுகிறது.", "A sense of renewal helps you bounce back from recent tiredness."),
        ],
        "MODERATE_FAVORABLE": [
            ("உடல்நிலை சீராக இருக்கும்; நேரத்திற்கு உணவும் போதுமான நீரும் எடுத்துக்கொள்வது நலம்.", "General health remains steady; timely meals and good hydration keep energy smooth."),
            ("மிதமான நடைப்பயிற்சி மற்றும் சுவாசப் பயிற்சி மன அழுத்தத்தைக் குறைக்கும்.", "Gentle walking and mindful breathing keep everyday stress low."),
            ("உடல் சமநிலையைக் காக்க இரவு தூக்க நேரத்தைத் தவறாமல் பின்பற்றுங்கள்.", "Maintaining a regular sleep schedule protects steady daily energy."),
            ("ஆரோக்கியமான வாழ்க்கை முறை மாற்றங்களைத் தொடங்க நல்ல தருணமாகும்.", "A supportive phase to build sustainable wellness habits."),
        ],
        "MIXED_BALANCED": [
            ("அதிக உழைப்பால் லேசான உடல் சோர்வு ஏற்படலாம்; இடைவேளை எடுத்து ஓய்வெடுப்பது அவசியம்.", "Heavy schedules may cause mild fatigue; brief rest breaks restore balance."),
            ("உணவுப் பழக்கத்தில் காரம் மற்றும் எண்ணெய் உணவுகளைக் குறைப்பது செரிமானத்திற்கு நல்லது.", "Moderating spicy or heavy foods supports comfortable digestion."),
            ("மன அழுத்தத்தைக் குறைக்கத் தியானம் அல்லது அமைதியான ஓய்வு நேரம் ஒதுக்குங்கள்.", "Dedicate quiet time for relaxation or meditation to keep stress in check."),
            ("சிறிய உடல் அசௌகரியங்களை அலட்சியம் செய்யாமல் ஆரம்பத்திலேயே கவனிப்பது நலம்.", "Attend promptly to minor discomforts rather than brushing them aside."),
        ],
        "CAUTIOUS": [
            ("உடல் மற்றும் மனச் சோர்வு அதிகரிக்காமல் இருக்க ஓய்விற்கு முன்னுரிமை அளியுங்கள்.", "Prioritize rest and recovery so physical or mental tiredness does not build up."),
            ("வெளி உணவுகள் மற்றும் நேரந்தவறிய உணவைத் தவிர்ப்பது ஆரோக்கியத்தைப் பாதுகாக்கும்.", "Avoid irregular meals and outside fast food to safeguard digestive health."),
            ("வழக்கமான மருந்துகள் மற்றும் மருத்துவ ஆலோசனைகளைத் தவறாமல் பின்பற்றுங்கள்.", "Stay consistent with prescribed routines and routine health checkups."),
            ("இரவு நீண்ட நேரம் கண்விழிப்பதைத் தவிர்ப்பது உடல் உஷ்ணத்தையும் தலைவலியையும் குறைக்கும்.", "Avoid late nights to keep heat-related fatigue and headaches away."),
        ],
        "CHALLENGING": [
            ("உடல்நலத்தில் மிகுந்த அக்கறை அவசியம்; அதிக உடல் உழைப்பு மற்றும் மன உளைச்சலைத் தவிர்க்கவும்.", "Take extra care of your health by avoiding overexertion and avoidable stress."),
            ("உணவு, தூக்கம் மற்றும் நீர்ச்சத்து ஆகியவற்றில் ஒழுங்கு பேணுவது பாதுகாப்பானது.", "Disciplined meals, hydration, and rest are essential for staying resilient."),
            ("நீண்டகால உடல்நலப் பிரச்சினை உள்ளவர்கள் மருத்துவரின் அறிவுரையைத் தவறாமல் கடைப்பிடிக்கவும்.", "Those managing ongoing health routines should follow medical guidance attentively."),
            ("அமைதியான மனநிலையும் லேசான உணவுப் பழக்கமும் உடல் சமநிலையைக் காக்க உதவும்.", "A calm pace and light, nourishing meals help maintain physical equilibrium."),
        ],
    },
    "travel": {
        "STRONG_FAVORABLE": [
            ("தொழில் மற்றும் குடும்பப் பயணங்கள் சுமூகமாகவும் பயனுள்ளதாகவும் அமையும்.", "Work and family journeys proceed smoothly and bring productive results."),
            ("ஆன்மீகத் தலப் பயணம் அல்லது நீண்ட தூரப் பயணத் திட்டங்களுக்கு சாதகமான சூழல் உள்ளது.", "Conditions favor pilgrimage plans or well-organized long-distance travel."),
            ("பயணத்தின் மூலம் நல்ல தொடர்புகளும் மனமகிழ்ச்சியும் கிடைக்க வாய்ப்புள்ளது.", "Journeys can bring rewarding meetings and refreshing experiences."),
            ("புதிய இடங்களுக்குச் செல்லும் பயணத் திட்டங்கள் தடையின்றி நிறைவேறும்.", "Travel itineraries unfold comfortably without notable friction."),
        ],
        "MODERATE_FAVORABLE": [
            ("குறுகிய தூரப் பயணங்கள் மற்றும் அன்றாடப் போக்குவரத்து சீராக இருக்கும்.", "Short trips and everyday commutes flow smoothly."),
            ("முன்கூட்டியே திட்டமிட்டு மேற்கொள்ளும் பயணங்கள் நல்ல பயன் தரும்.", "Well-planned journeys deliver dependable outcomes."),
            ("பயண ஆவணங்கள் மற்றும் நேர அட்டவணையைச் சரிபார்த்துக் கிளம்புவது சிறந்தது.", "Checking tickets and schedules ahead of departure ensures ease."),
            ("குடும்பத்துடன் மேற்கொள்ளும் சிறிய உலா மனதிற்குப் புத்துணர்ச்சி தரும்.", "A brief outing with family brings pleasant relaxation."),
        ],
        "MIXED_BALANCED": [
            ("பயணங்களில் சிறிய நேரத் தாமதம் ஏற்படலாம்; கூடுதல் அவகாசத்துடன் கிளம்புவது நல்லது.", "Minor transit delays are possible; leaving with buffer time keeps plans calm."),
            ("வாகனப் பராமரிப்பை முன்கூட்டியே சரிபார்ப்பது பாதுகாப்பான பயணத்திற்கு உதவும்.", "Inspecting vehicle readiness beforehand ensures safer travel."),
            ("அவசியமான பயணங்களை மட்டும் திட்டமிட்டு மேற்கொள்வது உடல் சோர்வைக் குறைக்கும்.", "Focusing on essential trips helps avoid unnecessary travel fatigue."),
            ("பயணத்தின் போது உடைமைகள் மற்றும் ஆவணங்களில் கவனம் தேவை.", "Keep belongings and travel documents securely organized while on the move."),
        ],
        "CAUTIOUS": [
            ("வாகனம் ஓட்டும்போது மிகுந்த விழிப்புணர்வும் வேகக் கட்டுப்பாடும் அவசியம்.", "Exercise heightened alertness and steady speed control while driving."),
            ("தேவையற்ற நீண்ட தூரப் பயணங்களைத் தவிர்ப்பது அல்லது ஒத்திவைப்பது நலம் தரும்.", "Postpone non-essential long-distance travel if feasible."),
            ("இரவுப் பயணங்களில் கூடுதல் பாதுகாப்பும் முன்னெச்சரிக்கையும் கடைப்பிடிக்கவும்.", "Take extra safety precautions during late-night travel."),
            ("பயணத் திட்டங்களில் கடைசி நேர மாற்றங்களுக்குத் தயாராக இருப்பது மன அமைதி தரும்.", "Stay flexible for last-minute itinerary adjustments."),
        ],
        "CHALLENGING": [
            ("அவசியமில்லாத பயணங்களைத் தவிர்த்துப் பாதுகாப்பாக இருப்பதே இந்தக் கட்டத்தில் சிறந்தது.", "Avoid non-essential travel where possible and prioritize safety."),
            ("வாகனப் பயணங்களில் அவசரமும் கவனச்சிதறலும் இல்லாமல் மிகுந்த நிதானம் காக்கவும்.", "Drive with extreme patience and zero distractions on the road."),
            ("பயணத்தின் போது உடல்நலம், குடிநீர் மற்றும் உடைமைப் பாதுகாப்பில் கூடுதல் கவனம் தேவை.", "Guard hydration, rest, and personal belongings carefully if travel is unavoidable."),
            ("நீண்ட பயணங்களுக்கு முன் அனைத்து ஏற்பாடுகளையும் இருமுறை உறுதிப்படுத்துவது அவசியம்.", "Double-check all arrangements before undertaking any mandatory long trip."),
        ],
    },
}


def _pick_idx(seed_key: str, n: int) -> int:
    digest = hashlib.sha256(seed_key.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big") % n


def _format_driver_cause_ta(driver: Dict, rasi_eval: Dict) -> str:
    """Builds a natural, factually grounded Tamil astrological cause phrase from actual Rules Engine output."""
    if not driver:
        rl = rasi_eval["rasiLordState"]
        return f"ராசி அதிபதி {rl['planet']['ta']} {HOUSE_MEANING_TA[rl['house']]} சஞ்சரிப்பதால்"

    p_code = driver["planetCode"]
    pf = next((x for x in rasi_eval["planetFactors"] if x["planetCode"] == p_code), None)
    if not pf:
        return f"{PLANET_NAMES[p_code]['ta']} சஞ்சாரத்தால்"

    p_ta = pf["planet"]["ta"]
    h_ta = HOUSE_MEANING_TA[pf["house"]]
    qualifiers = []
    if pf["dignityCode"] in ("UCHCHA", "MOOLATRIKONA", "SWAKSHETRA"):
        qualifiers.append(f"{pf['dignityLabel']['ta']} பலத்துடன்")
    elif pf["dignityCode"] == "NEECHA":
        qualifiers.append("நீச நிலையில்")
    elif pf["dignityCode"] == "NEECHA_BHANGA":
        qualifiers.append("நீசபங்க பலத்துடன்")
    if pf["isRetrograde"] and p_code not in ("RA", "KE"):
        qualifiers.append("வக்ர கதியில்")
    if pf["isCombust"]:
        qualifiers.append("அஸ்தமன நிலையில்")

    qual_str = (" " + ", ".join(qualifiers)) if qualifiers else ""
    vedha_note = ""
    if pf["vedhaBy"]:
        vedha_note = f" ({PLANET_NAMES[pf['vedhaBy']]['ta']} வேதை தடையுடன்)"

    role_prefix = ""
    if pf["functionalRole"] in ("RASI_LORD", "YOGAKARAKA", "TRIKONA_LORD"):
        role_prefix = f"{pf['functionalRoleLabel']['ta']} "

    return f"{role_prefix}{p_ta}{qual_str} {h_ta} சஞ்சரிப்பதால்{vedha_note}"


def _format_driver_cause_en(driver: Dict, rasi_eval: Dict) -> str:
    if not driver:
        rl = rasi_eval["rasiLordState"]
        return f"With Rasi Lord {rl['planet']['en']} transiting {HOUSE_MEANING_EN[rl['house']]}"

    p_code = driver["planetCode"]
    pf = next((x for x in rasi_eval["planetFactors"] if x["planetCode"] == p_code), None)
    if not pf:
        return f"With {PLANET_NAMES[p_code]['en']} transit active"

    mods = []
    if pf["dignityCode"] in ("UCHCHA", "MOOLATRIKONA", "SWAKSHETRA", "NEECHA", "NEECHA_BHANGA"):
        mods.append(pf["dignityLabel"]["en"].lower())
    if pf["isRetrograde"] and p_code not in ("RA", "KE"):
        mods.append("retrograde")
    if pf["isCombust"]:
        mods.append("combust")
    mod_txt = f" ({', '.join(mods)})" if mods else ""
    vedha_txt = f" with Vedha moderation from {PLANET_NAMES[pf['vedhaBy']]['en']}" if pf["vedhaBy"] else ""
    return f"With {pf['planet']['en']}{mod_txt} in {HOUSE_MEANING_EN[pf['house']]}{vedha_txt}"


def compose_rasi_prediction(eval_data: Dict, period_meta: Dict) -> Dict:
    """Composes a complete, coherent, non-repetitive Tamil & English Rasi prediction from structured rules output."""
    rasi_code = eval_data["rasiCode"]
    rasi_info = RASIS[rasi_code - 1]
    period = period_meta["period"]
    period_key = period_meta["periodKey"]
    temp = RASI_TEMPERAMENT[rasi_code]

    # Build all 9 sub-domains with explicit causal attribution + nuance
    domain_texts: Dict[str, Dict[str, str]] = {}
    for dom in DOMAINS:
        d_info = eval_data["domains"][dom]
        band = d_info["band"]
        variants = DOMAIN_INTERPRETATIONS[dom][band]
        driver = d_info.get("primaryDriver")
        seed = f"rasi:{rasi_code}:{dom}:{band}:{driver['planetCode'] if driver else 'RL'}:{driver['house'] if driver else 0}:{period}:{period_key}"
        body_ta, body_en = variants[_pick_idx(seed, len(variants))]

        cause_ta = _format_driver_cause_ta(driver, eval_data)
        cause_en = _format_driver_cause_en(driver, eval_data)

        # If mixed tension exists (both benefic + caution driver), add explicit nuance so there is zero contradiction!
        nuance_ta = ""
        nuance_en = ""
        if d_info.get("hasMixedTension") and d_info.get("cautionDriver") and d_info["cautionDriver"] != driver:
            c_code = d_info["cautionDriver"]["planetCode"]
            nuance_ta = f" எனினும் {PLANET_NAMES[c_code]['ta']} நிலை காரணமாக நிதானம் அவசியம்."
            nuance_en = f" However, {PLANET_NAMES[c_code]['en']}'s influence advises measured pacing."
        elif d_info.get("keyAspects"):
            asp = d_info["keyAspects"][0]
            if asp["tone"] == "PROTECTIVE":
                nuance_ta = f" மேலும் {PLANET_NAMES[asp['fromPlanet']]['ta']} {asp['aspectHouse']}-ஆம் பார்வை பாதுகாப்பு சேர்க்கிறது."
                nuance_en = f" Jupiter's {_ordinal_en(asp['aspectHouse'])} aspect adds steady protection."
            elif asp["tone"] == "DISCIPLINING":
                nuance_ta = f" {PLANET_NAMES[asp['fromPlanet']]['ta']} {asp['aspectHouse']}-ஆம் பார்வை ஒழுங்கான முயற்சியை வலியுறுத்துகிறது."
                nuance_en = f" Saturn's {_ordinal_en(asp['aspectHouse'])} aspect rewards disciplined patience."

        domain_texts[dom] = {
            "ta": f"{cause_ta}, {body_ta}{nuance_ta}",
            "en": f"{cause_en}, {body_en}{nuance_en}",
        }

    # Horizon-specific General Overview & One-Line Daily Summary (Guaranteed coherent with domain scores!)
    g_band = eval_data["generalBand"]
    mo = eval_data["moonState"]
    ju = eval_data["jupiterState"]
    sa = eval_data["saturnState"]
    rl = eval_data["rasiLordState"]

    band_overview_ta = {
        "STRONG_FAVORABLE": "ஆக்கப்பூர்வமான முன்னேற்றமும் மனநிறைவும் நிறைந்த சாதகமான காலகட்டமாக அமையும்.",
        "MODERATE_FAVORABLE": "சீரான வளர்ச்சியும் திட்டமிட்ட முயற்சிகளுக்கு நல்ல பலனும் கிடைக்கும் காலகட்டமாக இருக்கும்.",
        "MIXED_BALANCED": "நன்மைகளும் சிறிய சவால்களும் கலந்த சமநிலையான காலகட்டமாக இருக்கும்; நிதானம் நலம் தரும்.",
        "CAUTIOUS": "அவசர முடிவுகளைத் தவிர்த்து பொறுமையுடன் செயல்பட வேண்டிய கவனக் காலகட்டமாகும்.",
        "CHALLENGING": "வழக்கமான பணிகளில் மட்டும் கவனம் செலுத்தி அமைதியும் எச்சரிக்கையும் பேண வேண்டிய நேரமாகும்.",
    }[g_band]

    band_overview_en = {
        "STRONG_FAVORABLE": "this period brings constructive momentum and rewarding clarity.",
        "MODERATE_FAVORABLE": "steady progress and dependable outcomes accompany organized effort.",
        "MIXED_BALANCED": "this phase blends supportive openings with minor tests calling for calm balance.",
        "CAUTIOUS": "measured pacing and careful review help navigate subtle delays smoothly.",
        "CHALLENGING": "calm restraint and focusing on core priorities protect stability.",
    }[g_band]

    saturn_clause_ta = f" {eval_data['saturnPhase']['ta']} பின்னணி ஒழுங்கான உழைப்பை வலியுறுத்துகிறது." if eval_data.get("saturnPhase") else ""
    saturn_clause_en = f" {eval_data['saturnPhase']['en']} encourages steady discipline." if eval_data.get("saturnPhase") else ""

    chandra_clause_ta = " இன்று சந்திரன் அஷ்டம ஸ்தானத்தில் உள்ளதால் புதிய முக்கிய முடிவுகளில் நிதானம் காக்கவும்." if (period == "daily" and eval_data["isChandrashtamam"]) else ""
    chandra_clause_en = " Because Moon transits the 8th house (Chandrashtamam) today, pause before major new commitments." if (period == "daily" and eval_data["isChandrashtamam"]) else ""

    if period == "daily":
        general_ta = (
            f"{temp['ta']}, இன்று சந்திரன் {HOUSE_MEANING_TA[mo['house']]} மற்றும் "
            f"ராசி அதிபதி {rl['planet']['ta']} {HOUSE_MEANING_TA[rl['house']]} சஞ்சரிப்பதால், "
            f"{band_overview_ta}{chandra_clause_ta}{saturn_clause_ta}"
        )
        general_en = (
            f"{temp['en']}, with Moon in {HOUSE_MEANING_EN[mo['house']]} and Rasi Lord {rl['planet']['en']} in "
            f"{HOUSE_MEANING_EN[rl['house']]}, {band_overview_en}{chandra_clause_en}{saturn_clause_en}"
        )
    elif period == "weekly":
        fav_days_ta = ", ".join(f"{d['weekday']['ta']} ({d['date'][8:10]})" for d in eval_data.get("favorableDays", [])) or "வாரத்தின் நடுப்பகுதி"
        fav_days_en = ", ".join(f"{d['weekday']['en']} ({d['date'][8:10]})" for d in eval_data.get("favorableDays", [])) or "mid-week"
        general_ta = (
            f"{temp['ta']}, இந்த வாரம் ({period_meta['periodLabel']['ta']}) சந்திரனின் தொடர் சஞ்சாரமும் "
            f"குரு ({ju['house']}-ஆம் இடம்) – சனி ({sa['house']}-ஆம் இடம்) நிலைகளும் இணைந்து {band_overview_ta} "
            f"குறிப்பாக {fav_days_ta} ஆகிய நாட்கள் சுப முயற்சிகளுக்குச் சாதகமாக அமையும்.{saturn_clause_ta}"
        )
        general_en = (
            f"{temp['en']}, across this week ({period_meta['periodLabel']['en']}), Moon's progression alongside "
            f"Jupiter ({_ordinal_en(ju['house'])}) and Saturn ({_ordinal_en(sa['house'])}) indicates {band_overview_en} "
            f"Especially {fav_days_en} stand out as supportive days.{saturn_clause_en}"
        )
    elif period == "monthly":
        tm_span = eval_data.get("tamilMonthSpan", {"ta": "", "en": ""})
        general_ta = (
            f"{temp['ta']}, {tm_span['ta']} மாதக் காலகட்டத்தில் ({period_meta['periodLabel']['en']}) "
            f"சூரியன், செவ்வாய், புதன், சுக்கிரன் பெயர்ச்சிகளும் குரு ({ju['house']}-ஆம் இடம்) – சனி ({sa['house']}-ஆம் இடம்) "
            f"ஆதிக்கமும் இணைந்து {band_overview_ta}{saturn_clause_ta}"
        )
        general_en = (
            f"{temp['en']}, during {period_meta['periodLabel']['en']}, monthly inner-planet transits together with "
            f"Jupiter ({_ordinal_en(ju['house'])}) and Saturn ({_ordinal_en(sa['house'])}) indicate {band_overview_en}{saturn_clause_en}"
        )
    else:  # yearly (English or Tamil Solar Year — explicit 3-phase multi-transit analysis!)
        phases = eval_data.get("yearlyPhases", [])
        phase_ta = ""
        phase_en = ""
        if len(phases) >= 3:
            phase_ta = (
                f" ஆண்டின் முதற்கட்டம் ({phases[0]['range']}: குரு {phases[0]['jupiterHouse']}-ஆம் இடம்), "
                f"நடுக்கட்டம் ({phases[1]['range']}: குரு {phases[1]['jupiterHouse']}-ஆம் இடம்), "
                f"மற்றும் இறுதிக்கட்டம் ({phases[2]['range']}: குரு {phases[2]['jupiterHouse']}-ஆம் இடம்) என "
                f"மூன்று கட்டங்களாகப் பலன்கள் மாறுபடும்."
            )
            phase_en = (
                f" The year unfolds across three distinct transit phases: Phase 1 ({phases[0]['range']}, Jupiter in {_ordinal_en(phases[0]['jupiterHouse'])}), "
                f"Phase 2 ({phases[1]['range']}, Jupiter in {_ordinal_en(phases[1]['jupiterHouse'])}), and Phase 3 ({phases[2]['range']}, Jupiter in {_ordinal_en(phases[2]['jupiterHouse'])})."
            )
        general_ta = (
            f"{temp['ta']}, {period_meta['periodLabel']['ta']} முழுவதும் குரு, சனி ({sa['house']}-ஆம் இடம்), "
            f"ராகு–கேது பெயர்ச்சிப் போக்குகளின் அடிப்படையில் {band_overview_ta}{phase_ta}{saturn_clause_ta}"
        )
        general_en = (
            f"{temp['en']}, across {period_meta['periodLabel']['en']}, the full-year timeline of Jupiter, Saturn ({_ordinal_en(sa['house'])} house), "
            f"and Rahu–Ketu transits shows {band_overview_en}{phase_en}{saturn_clause_en}"
        )

    # Concise 1-line summary (specifically tailored for Home Page 12-Rasi Grid!)
    top_dom_code = max(DOMAINS, key=lambda d: eval_data["domains"][d]["score"])
    dom_labels_ta = {
        "career": "பணி முன்னேற்றம்", "business": "வணிக வளர்ச்சி", "finance": "நிதி நிலைத்தன்மை",
        "family": "குடும்ப மகிழ்ச்சி", "marriage": "இல்லற இணக்கம்", "relationships": "நட்பு ஒத்துழைப்பு",
        "education": "கல்வித் தெளிவு", "health": "ஆரோக்கிய உற்சாகம்", "travel": "சுப பயணம்",
    }
    dom_labels_en = {
        "career": "Career progress", "business": "Business momentum", "finance": "Financial steadiness",
        "family": "Family harmony", "marriage": "Marital warmth", "relationships": "Supportive ties",
        "education": "Study clarity", "health": "Steady vitality", "travel": "Smooth travel",
    }
    if period == "daily" and eval_data["isChandrashtamam"]:
        one_line = {
            "ta": "சந்திராஷ்டமம் — புதிய முடிவுகளில் நிதானமும் அமைதியும் அவசியம்",
            "en": "Chandrashtamam — stay calm and avoid rushed decisions",
        }
    elif g_band in ("STRONG_FAVORABLE", "MODERATE_FAVORABLE"):
        one_line = {
            "ta": f"{dom_labels_ta[top_dom_code]} · {eval_data['favorableDrivers'][0]['planet']['ta'] if eval_data['favorableDrivers'] else rl['planet']['ta']} சுப பலம்",
            "en": f"{dom_labels_en[top_dom_code]} · Supported by {eval_data['favorableDrivers'][0]['planet']['en'] if eval_data['favorableDrivers'] else rl['planet']['en']}",
        }
    elif g_band == "MIXED_BALANCED":
        one_line = {
            "ta": f"சமநிலை நாள் · {dom_labels_ta[top_dom_code]} சாதகம், திட்டமிடல் தேவை",
            "en": f"Balanced day · {dom_labels_en[top_dom_code]} positive with careful planning",
        }
    else:
        one_line = {
            "ta": f"நிதானம் அவசியம் · வழக்கமான பணிகளில் கவனம் செலுத்துங்கள்",
            "en": f"Measured pacing advised · Focus on steady routine priorities",
        }

    # Disjoint Favorable Factors & Attention Points (Zero Contradiction!)
    favorable_factors = [
        {
            "ta": f"{pf['planet']['ta']} ({pf['house']}-ஆம் இடம், {pf['dignityLabel']['ta']}) — ஆக்கப்பூர்வமான சுப ஆதரவு.",
            "en": f"{pf['planet']['en']} in {HOUSE_MEANING_EN[pf['house']]} ({pf['dignityLabel']['en']}) offers constructive support.",
        }
        for pf in eval_data.get("favorableDrivers", [])
    ]
    if not favorable_factors:
        favorable_factors.append(
            {
                "ta": f"ராசி அதிபதி {rl['planet']['ta']} வழிகாட்டுதல் பொறுமையான முயற்சிக்குத் துணைநிற்கும்.",
                "en": f"Rasi Lord {rl['planet']['en']} rewards disciplined, steady effort.",
            }
        )

    attention_points = [
        {
            "ta": f"{pf['planet']['ta']} ({pf['house']}-ஆம் இடம்{' · வக்ரம்' if pf['isRetrograde'] and pf['planetCode'] not in ('RA','KE') else ''}{' · அஸ்தமனம்' if pf['isCombust'] else ''}) — அவசர முடிவுகளைத் தவிர்த்து நிதானம் காக்கவும்.",
            "en": f"{pf['planet']['en']} in {HOUSE_MEANING_EN[pf['house']]} advises patience and careful verification.",
        }
        for pf in eval_data.get("attentionDrivers", [])
    ]
    if period == "daily" and eval_data["isChandrashtamam"]:
        attention_points.insert(
            0,
            {
                "ta": "சந்திராஷ்டம காலம் — புதிய ஒப்பந்தங்கள், வாக்குவாதம் மற்றும் அவசர பயணங்களைத் தவிர்ப்பது நலம்.",
                "en": "Chandrashtamam active — postpone major commitments, heated debates, and hurried travel.",
            },
        )
    if not attention_points:
        attention_points.append(
            {
                "ta": "அன்றாடச் செலவுகளிலும் நேர மேலாண்மையிலும் ஒழுங்கைப் பேணுவது மேலும் நல்ல பலன் தரும்.",
                "en": "Maintaining steady discipline in budgeting and scheduling maximizes positive results.",
            }
        )

    # Rule-based Traditional Remedy (linked strictly to primary attention planet or Rasi Lord — respectful, non-fearmongering)
    remedy_planet = eval_data["attentionDrivers"][0]["planetCode"] if eval_data.get("attentionDrivers") else rl["planetCode"]
    remedy_map = {
        "SU": ("காலை சூரிய தரிசனம் மற்றும் ஆதித்ய ஹ்ருதயம் பாராயணம் மனவலிமை தரும்.", "Morning Surya Namaskar or calm sunrise contemplation nurtures clarity."),
        "MO": ("அமைதியான தியானம் மற்றும் அம்மன் / சிவ வழிபாடு மன அமைதியை அதிகரிக்கும்.", "Quiet evening meditation or Goddess/Shiva prayer deepens emotional calm."),
        "MA": ("முருகப்பெருமான் வழிபாடு மற்றும் பொறுமையான பேச்சு நல்ல பலன் தரும்.", "Lord Murugan prayer and composed speech channel energy constructively."),
        "ME": ("மகாவிஷ்ணு வழிபாடு மற்றும் கல்விக்கு உதவுதல் தெளிவை அதிகரிக்கும்.", "Lord Vishnu prayer and supporting learning nurture clear judgment."),
        "JU": ("குரு பகவான் / தட்சிணாமூர்த்தி வழிபாடு மற்றும் பெரியோருக்கு மரியாதை நலம் சேர்க்கும்.", "Dakshinamurthy prayer and respecting mentors invite wisdom and grace."),
        "VE": ("மகாலட்சுமி வழிபாடு மற்றும் இல்லத்தில் அமைதி பேணுவது சுப பலன் தரும்.", "Mahalakshmi prayer and cultivating harmony at home bring serenity."),
        "SA": ("சனி பகவான் / ஆஞ்சநேயர் வழிபாடு மற்றும் ஏழைகளுக்கு உதவுதல் நிம்மதி தரும்.", "Hanuman prayer and humble service to those in need bring steadiness."),
        "RA": ("துர்க்கை அம்மன் வழிபாடு மற்றும் தெளிவான திட்டமிடல் குழப்பங்களைக் குறைக்கும்.", "Goddess Durga prayer and grounded planning clear mental restlessness."),
        "KE": ("விநாயகர் வழிபாடு மற்றும் ஆன்மீக வாசிப்பு தடைகளைக் கடக்க உதவும்.", "Lord Ganesha prayer and reflective stillness help navigate subtle delays."),
    }
    rem_ta, rem_en = remedy_map.get(remedy_planet, remedy_map["JU"])

    return {
        "rasiCode": rasi_code,
        "rasi": rasi_info,
        "period": period,
        "periodKey": period_key,
        "calendarSystem": period_meta["calendarSystem"],
        "periodStartDate": period_meta["periodStartDate"],
        "periodEndDate": period_meta["periodEndDate"],
        "periodLabel": period_meta["periodLabel"],
        "rulesVersion": eval_data["rulesVersion"],
        "generationSource": "AUTO_RULES",
        "oneLineSummary": one_line,
        "general": {"ta": general_ta, "en": general_en},
        "career": domain_texts["career"],
        "business": domain_texts["business"],
        "workBusiness": {
            "ta": f"{domain_texts['career']['ta']} {domain_texts['business']['ta']}",
            "en": f"{domain_texts['career']['en']} {domain_texts['business']['en']}",
        },
        "finance": domain_texts["finance"],
        "family": domain_texts["family"],
        "marriage": domain_texts["marriage"],
        "relationships": domain_texts["relationships"],
        "education": domain_texts["education"],
        "health": domain_texts["health"],
        "travel": domain_texts["travel"],
        "favorableFactors": favorable_factors,
        "attentionPoints": attention_points,
        "favorableDaysOrPeriods": eval_data.get("favorableDays") or eval_data.get("favorablePeriods") or [],
        "attentionDaysOrPeriods": eval_data.get("attentionDays") or eval_data.get("attentionPeriods") or [],
        "importantDates": eval_data.get("importantDates") or [],
        "majorTransits": eval_data.get("majorTransits") or eval_data.get("periodTransits") or [],
        "yearlyPhases": eval_data.get("yearlyPhases") or [],
        "luckyNumber": eval_data["lucky"]["number"],
        "luckyColour": eval_data["lucky"]["colour"],
        "luckyRuleAttribution": eval_data["lucky"]["ruleAttribution"],
        "remedy": {"ta": rem_ta, "en": rem_en},
        "disclaimer": TRADITIONAL_DISCLAIMER,
        "structuredFactors": {
            "generalScore": eval_data["generalScore"],
            "generalBand": eval_data["generalBand"],
            "isChandrashtamam": eval_data["isChandrashtamam"],
            "saturnPhase": eval_data["saturnPhase"],
            "domainScores": {d: eval_data["domains"][d]["score"] for d in DOMAINS},
            "domainBands": {d: eval_data["domains"][d]["band"] for d in DOMAINS},
            "planetHouses": {pf["planetCode"]: pf["house"] for pf in eval_data["planetFactors"]},
            "planetDignities": {pf["planetCode"]: pf["dignityCode"] for pf in eval_data["planetFactors"]},
            "vedhaObstructions": {pf["planetCode"]: pf["vedhaBy"] for pf in eval_data["planetFactors"] if pf["vedhaBy"]},
        },
    }


def compose_nakshatra_prediction(nak_eval: Dict, rasi_eval: Dict, period_meta: Dict) -> Dict:
    """Composes an independent 27-Nakshatra prediction separating Birth Star from Daily Transit Moon Star."""
    nak_code = nak_eval["nakshatraCode"]
    star = nak_eval["nakshatra"]
    transit_star = nak_eval["transitMoonNakshatra"]
    tara = nak_eval["tarabala"]
    lord_state = nak_eval["starLordState"]
    period = period_meta["period"]
    period_key = period_meta["periodKey"]

    star_lord_ta = nak_eval["starLord"]["ta"]
    star_lord_en = nak_eval["starLord"]["en"]

    # Explicit Birth Star vs Daily Transit Moon Star clarity!
    if period == "daily":
        tara_clause_ta = (
            f"உங்கள் ஜென்ம நட்சத்திரமான {star['ta']} ({nak_eval['ganaTa']}) நட்சத்திரத்திற்கு, "
            f"இன்றைய கோச்சார சந்திரன் சஞ்சரிக்கும் {transit_star['ta']} நட்சத்திரம் "
            f"‘{tara['ta']}’ அமைப்பைத் தருகிறது. "
            f"நட்சத்திர அதிபதி {star_lord_ta} {HOUSE_MEANING_TA[lord_state['house']]} ({lord_state['dignityLabel']['ta']}) சஞ்சரிப்பதால், "
        )
        tara_clause_en = (
            f"For your birth star {star['en']}, today's transit Moon in {transit_star['en']} forms "
            f"{tara['en']}. With Birth Star Lord {star_lord_en} in {HOUSE_MEANING_EN[lord_state['house']]} "
            f"({lord_state['dignityLabel']['en']}), "
        )
    else:
        tara_clause_ta = (
            f"உங்கள் ஜென்ம நட்சத்திரமான {star['ta']} ({nak_eval['ganaTa']}) அதிபதி {star_lord_ta} "
            f"{HOUSE_MEANING_TA[lord_state['house']]} ({lord_state['dignityLabel']['ta']}) சஞ்சரிக்கும் "
            f"இந்தக் காலகட்டத்தில் ({period_meta['periodLabel']['ta']}), "
        )
        tara_clause_en = (
            f"For your birth star {star['en']} during {period_meta['periodLabel']['en']}, "
            f"Birth Star Lord {star_lord_en} transiting {HOUSE_MEANING_EN[lord_state['house']]} "
            f"({lord_state['dignityLabel']['en']}) shapes the period: "
        )

    g_band = nak_eval["generalBand"]
    summary_tail_ta = {
        "STRONG_FAVORABLE": "முக்கிய முயற்சிகளில் தெளிவான வெற்றியும் ஆக்கப்பூர்வமான முன்னேற்றமும் கைகூடும்.",
        "MODERATE_FAVORABLE": "திட்டமிட்ட பணிகள் சுமூகமாக நிறைவேறி மனநிறைவு தரும்.",
        "MIXED_BALANCED": "வாய்ப்புகளும் பொறுமையும் இணைந்து செல்லும் சமநிலையான பலன் கிடைக்கும்.",
        "CAUTIOUS": "அவசரப்படாமல் நிதானமாகச் செயல்படுவது தேவையற்ற தடைகளைத் தவிர்க்க உதவும்.",
        "CHALLENGING": "புதிய அபாயங்களைத் தவிர்த்து வழக்கமான கடமைகளில் மட்டும் கவனம் செலுத்துவது பாதுகாப்பானது.",
    }[g_band]
    summary_tail_en = {
        "STRONG_FAVORABLE": "focused initiatives gain rewarding momentum and clarity.",
        "MODERATE_FAVORABLE": "organized plans move forward steadily with quiet satisfaction.",
        "MIXED_BALANCED": "openings and patience balance each other well.",
        "CAUTIOUS": "measured pacing helps avoid unnecessary obstacles.",
        "CHALLENGING": "deferring risky initiatives and sticking to steady essentials is safest.",
    }[g_band]

    # Compose independent domain texts keyed uniquely to (nak_code, star_lord, tara_code, domain)
    domain_texts: Dict[str, Dict[str, str]] = {}
    for dom in DOMAINS:
        d_info = nak_eval["domains"][dom]
        band = d_info["band"]
        variants = DOMAIN_INTERPRETATIONS[dom][band]
        seed = f"nak:{nak_code}:{star_lord_en}:{tara['code']}:{dom}:{band}:{period}:{period_key}"
        body_ta, body_en = variants[_pick_idx(seed, len(variants))]

        prefix_ta = f"{star['ta']} நட்சத்திர அதிபதி {star_lord_ta} ({lord_state['house']}-ஆம் இடம்) செல்வாக்கால், "
        prefix_en = f"Guided by {star['en']}'s lord {star_lord_en} in house {lord_state['house']}, "
        domain_texts[dom] = {
            "ta": f"{prefix_ta}{body_ta}",
            "en": f"{prefix_en}{body_en}",
        }

    fav_factors = [
        {
            "ta": f"ஜென்ம நட்சத்திர அதிபதி {star_lord_ta} ({lord_state['house']}-ஆம் இடம், {lord_state['dignityLabel']['ta']}) ஆதரவு.",
            "en": f"Birth star lord {star_lord_en} in house {lord_state['house']} ({lord_state['dignityLabel']['en']}).",
        }
    ]
    if tara["score"] > 0:
        fav_factors.insert(0, {"ta": f"இன்றைய கோச்சார சந்திரன் ({transit_star['ta']}) — {tara['ta']} சுப பலம்.", "en": f"Transit Moon ({transit_star['en']}) forms favorable {tara['en']}."})

    att_points = []
    if tara["isChandrashtamaStar"]:
        att_points.append({"ta": "17-ஆம் நட்சத்திர சந்திராஷ்டமக் கவனம் — முக்கிய முடிவுகளைத் தள்ளிப்போடுங்கள்.", "en": "17th-star Chandrashtamam caution — defer major new commitments."})
    elif tara["score"] < 0:
        att_points.append({"ta": f"இன்றைய கோச்சார சந்திரன் ({transit_star['ta']}) — {tara['ta']} என்பதால் அவசரத்தைத் தவிர்க்கவும்.", "en": f"Transit Moon ({transit_star['en']}) forms {tara['en']} — avoid rushed steps."})
    if lord_state["isRetrograde"] and nak_eval["starLordCode"] not in ("RA", "KE"):
        att_points.append({"ta": f"நட்சத்திர அதிபதி {star_lord_ta} வக்ர கதியில் உள்ளதால் பணிகளை இருமுறை சரிபார்க்கவும்.", "en": f"Birth star lord {star_lord_en} is retrograde — review commitments twice."})
    if not att_points:
        att_points.append({"ta": "நேர ஒழுங்கும் நிதானமான பேச்சும் சுப பலனை முழுமையாக்கும்.", "en": "Steady scheduling and composed communication maximize favorable outcomes."})

    remedy_ta = f"{star['ta']} நட்சத்திர அதிபதி {star_lord_ta} மற்றும் குலதெய்வ வழிபாடு மனத்தெளிவையும் அமைதியையும் தரும்."
    remedy_en = f"Quiet prayer honoring {star['en']}'s ruling planet {star_lord_en} supports mental clarity and steadiness."

    return {
        "nakshatraCode": nak_code,
        "nakshatra": star,
        "parentRasiCode": nak_eval["parentRasiCode"],
        "parentRasi": nak_eval["parentRasi"],
        "period": period,
        "periodKey": period_key,
        "calendarSystem": period_meta["calendarSystem"],
        "periodStartDate": period_meta["periodStartDate"],
        "periodEndDate": period_meta["periodEndDate"],
        "periodLabel": period_meta["periodLabel"],
        "rulesVersion": nak_eval["rulesVersion"],
        "generationSource": "AUTO_RULES",
        "birthNakshatraVsTransit": {
            "birthNakshatraCode": nak_code,
            "birthNakshatra": star,
            "transitMoonNakshatraCode": nak_eval["transitMoonNakshatraCode"],
            "transitMoonNakshatra": transit_star,
            "tarabala": tara,
        },
        "summary": {"ta": f"{tara_clause_ta}{summary_tail_ta}", "en": f"{tara_clause_en}{summary_tail_en}"},
        "career": domain_texts["career"],
        "business": domain_texts["business"],
        "finance": domain_texts["finance"],
        "family": domain_texts["family"],
        "marriage": domain_texts["marriage"],
        "relationships": domain_texts["relationships"],
        "education": domain_texts["education"],
        "health": domain_texts["health"],
        "travel": domain_texts["travel"],
        "favorableFactors": fav_factors,
        "attentionPoints": att_points,
        "favorableDaysOrPeriods": nak_eval.get("favorableDays") or nak_eval.get("favorablePeriods") or [],
        "attentionDaysOrPeriods": nak_eval.get("attentionDays") or nak_eval.get("attentionPeriods") or [],
        "luckyNumber": nak_eval["lucky"]["number"],
        "luckyColour": nak_eval["lucky"]["colour"],
        "luckyRuleAttribution": nak_eval["lucky"]["ruleAttribution"],
        "remedy": {"ta": remedy_ta, "en": remedy_en},
        "disclaimer": TRADITIONAL_DISCLAIMER,
        "structuredFactors": {
            "generalScore": nak_eval["generalScore"],
            "generalBand": nak_eval["generalBand"],
            "tarabalaCode": tara["code"],
            "starLordCode": nak_eval["starLordCode"],
            "starLordHouse": lord_state["house"],
            "starLordDignity": lord_state["dignityCode"],
            "domainScores": {d: nak_eval["domains"][d]["score"] for d in DOMAINS},
        },
    }


def validate_prediction_bundle(bundle: Dict) -> Dict:
    """Layer 6: Factual Grounding, Coherence & Safety Validator before any DB persistence/publish."""
    errors: List[str] = []
    rasi_preds = bundle.get("rasiPredictions", [])
    nak_preds = bundle.get("nakshatraPredictions", [])

    if len(rasi_preds) != 12:
        errors.append(f"Expected 12 Rasi predictions, got {len(rasi_preds)}")
    if len(nak_preds) != 27:
        errors.append(f"Expected 27 Nakshatra predictions, got {len(nak_preds)}")

    # 1. Safety / No forbidden fearmongering or guaranteed-claim phrases
    for item in rasi_preds + nak_preds:
        for field in ("general", "summary", "career", "business", "finance", "family", "marriage", "relationships", "education", "health", "travel"):
            val = item.get(field)
            if isinstance(val, dict):
                combined = f"{val.get('ta', '')} {val.get('en', '')}".lower()
                for bad in FORBIDDEN_PHRASES:
                    if bad.lower() in combined:
                        errors.append(f"Forbidden phrase '{bad}' detected in {field}")

    # 2. Uniqueness check: no two Rasis may have identical general Tamil text
    rasi_generals = [r["general"]["ta"] for r in rasi_preds]
    if len(set(rasi_generals)) != len(rasi_generals):
        errors.append("Duplicate Tamil general prediction detected across Rasis")

    # 3. Uniqueness check: no two Nakshatras may have identical Tamil summary
    nak_summaries = [n["summary"]["ta"] for n in nak_preds]
    if len(set(nak_summaries)) != len(nak_summaries):
        errors.append("Duplicate Tamil summary detected across Nakshatras")

    return {"valid": len(errors) == 0, "errors": errors}


def compose_full_prediction_bundle(rules_result: Dict) -> Dict:
    """Composes & validates all 12 Rasi + 27 Nakshatra predictions from Rules Engine output."""
    period_meta = {
        "period": rules_result["period"],
        "periodKey": rules_result["periodKey"],
        "calendarSystem": rules_result["calendarSystem"],
        "periodStartDate": rules_result["periodStartDate"],
        "periodEndDate": rules_result["periodEndDate"],
        "periodLabel": rules_result["periodLabel"],
    }

    rasi_preds = [
        compose_rasi_prediction(rules_result["rasiEvaluations"][r], period_meta)
        for r in range(1, 13)
    ]
    nak_preds = [
        compose_nakshatra_prediction(
            rules_result["nakshatraEvaluations"][n],
            rules_result["rasiEvaluations"][rules_result["nakshatraEvaluations"][n]["parentRasiCode"]],
            period_meta,
        )
        for n in range(1, 28)
    ]

    bundle = {
        **period_meta,
        "rulesVersion": rules_result["rulesVersion"],
        "aiPolishUsed": False,
        "snapshot": {
            "dateIst": rules_result["snapshot"]["dateIst"],
            "referenceTimeIst": rules_result["snapshot"]["referenceTimeIst"],
            "engineVersion": rules_result["snapshot"]["engineVersion"],
            "ayanamsaType": rules_result["snapshot"]["ayanamsaType"],
            "ayanamsaDeg": rules_result["snapshot"]["ayanamsaDeg"],
            "lunarNodeMode": rules_result["snapshot"]["lunarNodeMode"],
            "tamilSolar": rules_result["snapshot"]["tamilSolar"],
            "positions": rules_result["snapshot"]["positions"],
            "conjunctions": rules_result["snapshot"]["conjunctions"],
            "yogas": rules_result["snapshot"]["yogas"],
            "moonMovement": rules_result["snapshot"]["moonMovement"],
            "periodTransits": rules_result["snapshot"].get("periodTransits") or rules_result["snapshot"].get("majorTransits") or [],
        },
        "rasiPredictions": rasi_preds,
        "nakshatraPredictions": nak_preds,
    }

    validation = validate_prediction_bundle(bundle)
    bundle["validation"] = validation
    return bundle
