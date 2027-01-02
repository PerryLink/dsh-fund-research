# dsh-fund-research

[![npm](https://img.shields.io/npm/v/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fund-research/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fund-research?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fund-research?ref=badge)

**6-अंकीय चीनी म्यूचुअल फंड कोड दर्ज करें और एक सीलबंद शोध रिपोर्ट प्राप्त करें जहाँ प्रत्येक संख्या उसके स्रोत स्नैपशॉट तक ट्रेस होती है और कमियाँ स्पष्ट रूप से घोषित की जाती हैं।**
*输入六位基金代码，拿到一份每个数字都可回溯、缺口显式声明的封存研究报告。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (सत्यापित `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · सामुदायिक प्लगइन, DeepSeek से संबद्ध नहीं

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **19,022** (2026-08-19 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-fund-research); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

> **शोध एवं अनुपालन सूचना:** यह प्लगइन केवल शोध संदर्भ के लिए सार्वजनिक रूप से प्रकट म्यूचुअल फंड डेटा पर निश्चित मीट्रिक की गणना करता है। यह **कोई निवेश सलाह, रिटर्न पूर्वानुमान या ट्रेडिंग निष्पादन प्रदान नहीं करता**।

```sh
dsh plugin --profile web add dsh-fund-research
```

![Real tool-result card of dsh-fund-research in DSH Web GUI showing fund_research inputs and the sealed report traceability tally (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## अवलोकन

`dsh-fund-research` DeepSeek Harness के लिए एक चीनी सार्वजनिक म्यूचुअल फंड शोध प्लगइन है। यह सार्वजनिक Eastmoney / Tiantian Fund एंडपॉइंट्स से विनम्रतापूर्वक डेटा लाता है, विशुद्ध निश्चित कोड में रिटर्न, अस्थिरता, अधिकतम ड्रॉडाउन, शार्प अनुपात, होल्डिंग्स संकेंद्रण और शैली बकेट की गणना करता है, सीलबंद `snapshot.json` के विरुद्ध प्रत्येक मुख्य संख्या को सत्यापित करता है, और SHA-256 मैनिफ़ेस्ट तथा प्रति-संख्या ट्रेसबिलिटी परिशिष्ट के साथ एक संस्करणित Markdown रिपोर्ट लिखता है। जब भी कोई अपस्ट्रीम स्रोत विफल या अवनत होता है, तो प्रभावित अनुभाग संख्याएँ गढ़ने के बजाय स्पष्ट डेटा अंतर घोषित करते हैं।

## त्वरित शुरुआत

```sh
# 1. इंस्टॉल करें (एक चुनें; सक्रिय करने के लिए प्रोफ़ाइल पुनरारंभ करें)
dsh plugin --profile web add dsh-fund-research
# या git चैनल: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# या स्थानीय टारबॉल: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

डिफ़ॉल्ट सीधे काम करते हैं। एजेंट से सीलबंद रिपोर्ट बनाने को कहें:

```text
> Run fund_research for fund 161725
```

सीलबंद आउटपुट डायरेक्टरी:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # कच्चा निकाला गया डेटा + निश्चित मीट्रिक + प्रति-स्रोत sha256
├── sources-discovery.json   # एंडपॉइंट सूची + कवरेज + कमियाँ
├── report.md                # SVG चार्ट और ट्रेसबिलिटी परिशिष्ट सहित शोध रिपोर्ट
└── manifest.json            # स्नैपशॉट/रिपोर्ट हैश, पैरामीटर, सत्यापक इंजन, कमियाँ
```

> **सुझाव:** कैटलॉग स्रोत `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` के माध्यम से DSH Desktop Market में भी उपलब्ध है। बेयर प्रोफ़ाइल में `dsh-storage` स्टैक शामिल होना चाहिए। `dsh plugin --profile web remove dsh-fund-research` से हटाएँ।

### अनुमतियाँ, नेटवर्क और लागत एक नज़र में

| मद | विवरण |
|---|---|
| **स्थानीय अनुमतियाँ** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none`; केवल `reportRoot` और `dsh_fund_research` स्टोरेज डोमेन में लिखता है |
| **मॉडल और संदर्भ** | मीट्रिक गणना, SVG चार्ट और ट्रेसबिलिटी जाँच कोड में निश्चित रूप से चलती हैं (0 LLM अंकगणित); `promptSection` डिफ़ॉल्ट रूप से बंद है |
| **बाहरी कॉल और लागत** | `Free` (1000ms थ्रॉटलिंग और 12h कैश TTL के साथ बिना कुंजी वाले सार्वजनिक Eastmoney/Tiantian Fund एंडपॉइंट्स; `offline: true` होने पर शून्य नेटवर्क) |
| **अनइंस्टॉल** | `dsh plugin --profile web remove dsh-fund-research` |

## मुख्य क्षमताएँ

- **ट्रेस करने योग्य सीलबंद रिपोर्ट (`fund_research`)**: एकल `code` और अलग-अलग मल्टी-फंड `codes` फ़ैन-आउट का समर्थन करता है; अवलोकन, प्रदर्शन, होल्डिंग्स, शैली, प्रबंधक, बेंचमार्क, जोखिम/कमियाँ, अस्वीकरण, SVG चार्ट और प्रति-संख्या ट्रेसबिलिटी परिशिष्ट रेंडर करता है, जिसमें `asOfDate` कटऑफ़, `resume`, `includeComparison`, और `includeWalkForward` शामिल हैं।
- **क्रॉस-फंड वर्कबेंच**: `fund_search` (नाम/पिनयिन/कोड खोज), `fund_snapshot` (हल्का स्नैपशॉट कार्ड), `fund_compare` (साझा कटऑफ़ तिथि पर संरेखित 2–8 फंड और शीर्ष-10 सामान्य होल्डिंग्स), और `fund_portfolio` (1–8 भारित फंड का स्थिर-भार NAV और भारित शीर्ष-10 एक्सपोज़र)।
- **सत्यापन और केवल-पठन समीक्षा**: वैकल्पिक `dsh-data-quality` को जोड़ता है या `builtin-fallback` पर जाता है; वैकल्पिक `fund-review` केवल-पठन समीक्षा जॉब चलाता है जो `review-note.md` लिखता है।
- **वेब कार्ड, सेवा और कमांड**: वैकल्पिक `client.js` 5 टूल-व्यू कार्ड, लाइव वोलेटाइल सेटिंग्स (`promptSection` / `offline` / `styleQuotes`), और दाएँ-साइडबार रिपोर्ट इंडेक्स पंजीकृत करता है; केवल-पठन `ctx.fundResearch` और `/fund-research` उजागर करता है।

## यह कैसे काम करता है

![dsh-fund-research four-stage pipeline diagram: polite collection from Eastmoney/Tiantian endpoints, hashed snapshot sealing, pure-function metric calculation, and verified report sealing with traceability loop](docs/assets/dsh-fund-research-flow-v5-light.svg)

चार-चरणीय पाइपलाइन (संग्रह → स्नैपशॉट → गणना → सत्यापन और सील) कच्चे पेलोड, निश्चित मीट्रिक और सत्यापन निर्णयों को स्पष्ट रूप से अलग रखती है। प्रत्येक रन पिछले रन को ओवरराइट किए बिना एक अपरिवर्तनीय संस्करणित डायरेक्टरी में सील होता है; `.tracking.jsonl` इतिहास जोड़ता है, `.run-state.json` सुरक्षित पुनरारंभ सक्षम करता है, और `offline: true` शून्य आउटबाउंड कॉल के साथ चलता है।

## कमांड, टूल और UI

### टूल और कमांड सतह

| सतह | मुख्य तर्क | विवरण |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | ट्रेस करने योग्य Markdown शोध रिपोर्ट बनाएँ और सील करें |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | हल्का स्नैपशॉट कार्ड सील करें (NAV, रिटर्न, आकार, प्रबंधक, शीर्ष 3 होल्डिंग्स) |
| `fund_search` | `query`, `limit?` (1–20) | नाम, पिनयिन या कोड से सार्वजनिक म्यूचुअल फंड खोजें |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | संरेखित विंडो तुलना और शीर्ष-10 सामान्य होल्डिंग्स |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | स्थिर-भार पोर्टफोलियो NAV और भारित शीर्ष-10 एक्सपोज़र |
| `/fund-research` | `list \| latest \| headline` | वर्तमान सेशन में सीलबंद रिपोर्ट और सुर्खियों का त्वरित दृश्य |

### उदाहरण आउटपुट

`fund_research({ code: "161725", sections: ["overview", "disclaimer"] })` कॉल करने पर:

```text
招商中证白酒指数(LOF)A（161725）研究报告已封存 — 仅供研究参考，不构成投资建议
版本目录 20261019-124928；报告 fund-reports/161725/20261019-124928/report.md
manifest fund-reports/161725/20261019-124928/manifest.json（报告 sha256 f74b1446d544…）
数字回溯表核查（builtin-fallback）：verified 5 / mismatch 0 / not-found 0 / unverifiable 0
采集方式：快照复用（offline）；章节：overview、disclaimer
```

अमान्य कैलेंडर तिथि विफलता शाखा `{"code":"161725","asOfDate":"2024-02-30"}`:

```text
isError=true; error.message=asOfDate must be a real calendar date, got "2024-02-30"
```

## कॉन्फ़िगरेशन

सबसे सामान्य 7 कुंजियाँ नीचे सूचीबद्ध हैं (`promptSection`, `offline`, और `styleQuotes` लाइव वोलेटाइल सेटिंग्स हैं जिन्हें रीलोड किए बिना Plugins पृष्ठ में संपादित किया जा सकता है)। सभी **15 कुंजियों** और पूर्ण पैच उदाहरण के लिए [docs/configuration.md](docs/configuration.md) देखें।

| कुंजी | डिफ़ॉल्ट | अर्थ |
|---|---|---|
| `enabled` | `true` | मुख्य स्विच; `false` होने पर कुछ भी माउंट नहीं करता |
| `promptSection` | `false` | डिप्लॉयमेंट सिस्टम प्रॉम्प्ट में संक्षिप्त फंड-रिसर्च भूमिका अनुभाग पंजीकृत करें (डिफ़ॉल्ट रूप से बंद) |
| `offline` | `false` | कभी नेटवर्क अनुरोध न करें; केवल स्थानीय स्नैपशॉट पढ़ें |
| `reportRoot` | `fund-reports` | सीलबंद रिपोर्ट ट्री के लिए रूट डायरेक्टरी |
| `cacheTtlHours` | `12` | घंटों में स्टोरेज-डोमेन स्नैपशॉट पुन: उपयोग विंडो |
| `requestIntervalMs` | `1000` | आउटबाउंड अनुरोधों के बीच न्यूनतम अंतराल |
| `riskFreeRate` | `0.02` | शार्प अनुपात के लिए प्रयुक्त वार्षिक जोखिम-मुक्त दर |

## सुरक्षा सीमाएँ, अनुमतियाँ और सीमाएँ

- **सर्वोत्तम उपयोग**: सार्वजनिक चीनी म्यूचुअल फंड खुलासे एकत्र करना, निश्चित प्रदर्शन/होल्डिंग्स मीट्रिक की गणना करना, फंडों की तुलना करना और ऑडिटेबल रिपोर्ट सील करना।
- **गैर-लक्ष्य**: कोई निवेश सलाह, खरीद/बिक्री संकेत या ट्रेडिंग नहीं; कोई शुल्क/कर/स्लिपेज मॉडलिंग या इंट्राडे लाइव अनुमान नहीं; कभी रिमोट JavaScript निष्पादित नहीं करता (`pingzhongdata` पेलोड को स्थैतिक रूप से स्कैन किया जाता है)।
- **स्थानीय विश्वास सीमा**: URL या पथ छूने से पहले 6-अंकीय फंड कोड सत्यापित करता है और सीधे Node `fs` तथा होस्ट fetch का उपयोग करके केवल `reportRoot` के अंतर्गत लिखता है (विश्वसनीय स्थानीय प्रोफ़ाइल के लिए)। [PRIVACY.md](PRIVACY.md) और [SECURITY.md](SECURITY.md) देखें।
- **ज्ञात सीमाएँ**: अपस्ट्रीम HTML/JS लेआउट परिवर्तन चुपचाप गलत पार्सिंग के बजाय स्पष्ट `SourceParseError` अंतर ट्रिगर करते हैं; होल्डिंग्स त्रैमासिक खुलासे हैं; शैली श्रेय निश्चित मार्केट-कैप/PE बकेट का उपयोग करता है; `asOfDate` केवल NAV श्रृंखला को काटता है जबकि होल्डिंग्स/आकार/प्रबंधक संग्रह-दिवस के स्नैपशॉट दर्शाते हैं।

## संगतता

| आयाम | स्थिति |
|---|---|
| **होस्ट** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (`v0.4.0-rc.1` पर सत्यापित; [docs/compatibility.md](docs/compatibility.md) देखें) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (होस्ट रनटाइम लाइन `^24.22.3 \|\| >=26.13.1`) |
| **प्लेटफ़ॉर्म** | Windows / macOS / Linux (होस्ट प्लगइन + वैकल्पिक वेब कार्ड और साइडबार इंडेक्स) |
| **डेटा स्रोत** | सार्वजनिक Eastmoney / Tiantian Fund एंडपॉइंट्स (बिना कुंजी, बिना लॉगिन) |

## एक्सटेंशन और उन्नत उपयोग

- **अंतर्निहित कार्यप्रणाली कौशल**: सभी गणित को कोड में रखते हुए मीट्रिक परिभाषाओं, अंतर रिपोर्टिंग और अनुपालन शब्दावली को मानकीकृत करने के लिए `fund-research` कौशल शामिल है।
- **बैकग्राउंड जॉब और Cordis इवेंट**: `fund_research`, `fund_compare`, और `fund_portfolio` `background: true` स्वीकार करते हैं; सीलिंग टाइप्ड `fund-research/snapshot` और `fund-research/report` Cordis इवेंट उत्सर्जित करती है।

## अक्सर पूछे जाने वाले प्रश्न

1. **रिपोर्ट और स्नैपशॉट कहाँ संग्रहीत होते हैं? क्या नए रन पुराने संस्करणों को ओवरराइट करते हैं?**
   प्रत्येक रन `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/` (मल्टी-फंड रन के लिए `compare/` और `portfolio/`) में सील होता है और कभी पिछले संस्करणों को ओवरराइट नहीं करता।
2. **यदि कोई अपस्ट्रीम स्रोत टूट जाए या फ़ॉर्मेट बदल दे तो क्या होता है?**
   सख्त पार्सर `SourceParseError` उठाते हैं और मान गढ़ने के बजाय प्रभावित अनुभागों में स्पष्ट डेटा अंतर दिखाते हैं।
3. **क्या यह अन्य प्लगइन के टूल, सेवाओं या रूट के साथ टकराएगा?**
   नहीं। सभी 5 टूल `fund_`-प्रीफ़िक्स्ड हैं, इनमें कोई वॉटरफ़ॉल हुक या `webServer` प्रीफ़िक्स नहीं है, और अनुपस्थित होने पर वैकल्पिक होस्ट सेवाएँ सहजता से डिग्रेड हो जाती हैं।
4. **एक शोध रन कितना भारी होता है?**
   सभी गणित शून्य LLM अंकगणित के साथ स्थानीय रूप से चलता है; स्नैपशॉट 12 घंटे के भीतर पुनः उपयोग होते हैं और `offline: true` शून्य नेटवर्क कॉल करता है।

## इकोसिस्टम और इंटरऑपरेबिलिटी

- वितरण और गाइड: [Gitee Mirror](https://gitee.com/perrylink/dsh-fund-research) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-fund-research) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research) · [DSH Market](https://dsh.market/) · [Plugin Guide](https://perrylink.github.io/dsh-plugin-guide/)
- सभी 99 PerryLink प्लगइन का पूर्ण कैटलॉग: [Plugin Family](docs/family.md)।

## विकास और लाइसेंस

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && node scripts/check-endpoints.mjs && pnpm pack
```

<!-- automd:footer -->
[CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md), और [CHANGELOG](CHANGELOG.md) देखें। [Apache-2.0](LICENSE) के तहत लाइसेंस प्राप्त।
<!-- /automd:footer -->
