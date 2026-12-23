import type { LeanSystemDefinition } from '../types/game';

export const LEAN_SYSTEMS: LeanSystemDefinition[] = [
  {
    id: 'five_s_wastes',
    code: '5S',
    name: { ar: 'نظام 5S والهدر الثمانية (DOWNTIME)', en: '5S & The 8 Wastes (DOWNTIME)' },
    simpleSummary: {
      ar: 'ترتيب المكان وإزالة أي شيء يعطل العامل؛ التنظيف نفسه يكشف الأعطال المخفية مثل تسريب الزيت.',
      en: 'Organize the floor and remove clutter; Shine doubles as preventive inspection that exposes hidden oil leaks.',
    },
    engineeringFormula: 'Sort → Set in Order → Shine → Standardize → Sustain',
    applianceExample: {
      ar: 'في خط المبرد الصحراوي: وضع مفاتيح الربط على لوحة ظل يوفر 11 ثانية بحث في كل مبرد!',
      en: 'Desert Cooler Line: Mounting wrenches on a Shadow Board cuts 11s of search waste per cooler!',
    },
    howToApplyInGame: {
      ar: 'اضغط على الصناديق وبقع الزيت على الأرضية لتطهيرها بـ 5S وثبّت لوحة الظل على أرض المصنع.',
      en: 'Tap floor crates & oil spills to 5S Red-Tag zap them, then snap the Shadow Board onto the floor.',
    },
    practiceChapterId: 'ch02_5s_storm',
  },
  {
    id: 'takt_flow',
    code: 'TAKT',
    name: { ar: 'وقت التاكت والتدفق المستمر (Takt & Flow)', en: 'Takt Time & Continuous Flow' },
    simpleSummary: {
      ar: 'التاكت هو "نبض طلب العميل": كل كام ثانية لازم تطلع جهاز عشان تلحق الشاحنة بدون تأخير ولا تكديس.',
      en: 'Takt is the heartbeat of customer demand: how often a unit must finish to fill the truck on time.',
    },
    engineeringFormula: 'Takt Time = Net Available Time / Customer Demand',
    applianceExample: {
      ar: 'لو شاحنة تطلب 15 مبرد في 75 ثانية، لازم يخرج مبرد كل 5 ثواني بالضبط!',
      en: 'If a truck needs 15 coolers in 75s, one cooler must exit every 5.0 seconds!',
    },
    howToApplyInGame: {
      ar: 'راقب عدّاد الشاحنة ومؤشر Pro OEE واشحن الأجهزة قبل نفاد الوقت.',
      en: 'Track the truck countdown & Pro OEE Takt metric to beat demand smoothly.',
    },
    practiceChapterId: 'ch01_garage_start',
  },
  {
    id: 'toc_yamazumi',
    code: 'TOC',
    name: { ar: 'نظرية القيود وموازنة الخط (TOC & Yamazumi)', en: 'Theory of Constraints & Yamazumi Balance' },
    simpleSummary: {
      ar: 'سرعة المصنع كله محكومة بأبطأ محطة (عنق الزجاجة) — انقل منها المهام الزائدة للمحطات الأسرع لتتوازن كل الخطوط.',
      en: 'Your entire factory moves at the speed of its slowest station (bottleneck)—rebalance tasks off it to unlock flow.',
    },
    engineeringFormula: 'Line Efficiency = Sum(CT) / (Stations × Bottleneck CT)',
    applianceExample: {
      ar: 'نقل تثبيت الملصق والمقبض من محطة باب الميكروويف المزدحمة إلى محطة التغليف الفارغة.',
      en: 'Shifting decal & handle assembly off overloaded Microwave Door station to lighter packing.',
    },
    howToApplyInGame: {
      ar: 'اضغط زر "⚖️ موازنة Yamazumi" أثناء الوردية والعب تحدي نقل المهام أسفل خط التاكت الأحمر!',
      en: 'Hit "⚖️ Yamazumi Balance" during a shift and move work blocks below the red Takt line!',
    },
    practiceChapterId: 'ch05_bottleneck_rush',
  },
  {
    id: 'jidoka_andon',
    code: 'ANDON',
    name: { ar: 'الجيدوكا والأندون (Jidoka & Andon)', en: 'Jidoka (Built-in Quality) & Andon' },
    simpleSummary: {
      ar: 'لا تمرّر جهازاً معيباً أبداً! أوقف العيب فور ظهوره على السير قبل ما يوصل للعميل ويكلفك غرامة وسمعة.',
      en: 'Never pass a defect downstream! Pull the Andon cord the instant a faulty unit appears.',
    },
    engineeringFormula: 'FPY = Good Units First Pass / Total Units Produced',
    applianceExample: {
      ar: 'اصطياد ميكروويف بحشوة باب تالفة قبل شحنه للعميل يوفر غرامة استرجاع ضخمة.',
      en: 'Intercepting a microwave with a torn door seal before shipping prevents costly recalls.',
    },
    howToApplyInGame: {
      ar: 'اضغط فوراً على أي مبرد أو ميكروويف يضيء بالأحمر على السير قبل وصوله للشاحنة!',
      en: 'Tap glowing red defective appliances on the belt before they load into the truck!',
    },
    practiceChapterId: 'ch03_quality_alert',
  },
  {
    id: 'poka_yoke',
    code: 'PY',
    name: { ar: 'منع الخطأ الفيزيائي (Poka-Yoke)', en: 'Poka-Yoke (Mistake-Proofing)' },
    simpleSummary: {
      ar: 'بدل ما تلوم العامل، صمّم حساس أو دليل ميكانيكي يجعل التركيب الغلط مستحيلاً تلقائياً!',
      en: 'Instead of blaming operators, engineer a sensor or physical jig that makes mistakes impossible!',
    },
    engineeringFormula: 'Error Proofing → Defect Rate → ~0% (Zero Inspection Waste)',
    applianceExample: {
      ar: 'فيش كهرباء مرمّزة غير متماثلة في الميكروويف وحساس محاذاة ضوئي لموتور المبرد.',
      en: 'Keyed high-voltage microwave connectors & optical alignment sensors for cooler motors.',
    },
    howToApplyInGame: {
      ar: 'اشترِ حساس Poka-Yoke من المتجر وثبّته على الهولوجرام المضيء في أرض المصنع!',
      en: 'Purchase the Poka-Yoke Sensor in Shop and snap it onto its 3D hologram on the floor!',
    },
    practiceChapterId: 'ch03_quality_alert',
  },
  {
    id: 'smed',
    code: 'SMED',
    name: { ar: 'تبديل القوالب السريع (SMED)', en: 'SMED (Single-Minute Exchange of Die)' },
    simpleSummary: {
      ar: 'حوّل تغيير قالب الماكينة من ساعة توقف إلى "سباق فورمولا 1" في دقائق بتجهيز الأدوات مسبقاً ومثبتات سريعة.',
      en: 'Turn hour-long changeovers into F1 pit-stops by externalizing prep and using quick-clamps.',
    },
    engineeringFormula: 'Separate Internal Setup → Convert to External → Streamline Clamps',
    applianceExample: {
      ar: 'تبديل قالب حقن خزان المبرد 45L → 65L في 8 دقائق بدل 46 دقيقة.',
      en: 'Swapping 45L → 65L cooler tank injection molds in 8 min instead of 46 min.',
    },
    howToApplyInGame: {
      ar: 'العب سباق تبديل القالب SMED في الفصول 4، 7، 10، 12 واشترِ عربة Quick-Clamp لتقليل المسامير!',
      en: 'Ace the SMED Pit-Stop mini-game in Ch 4/7/10/12 and deploy the SMED Cart to cut clamps!',
    },
    practiceChapterId: 'ch04_microwave_smed',
  },
  {
    id: 'tpm',
    code: 'TPM',
    name: { ar: 'الصيانة الإنتاجية الشاملة (TPM & OEE)', en: 'Total Productive Maintenance (TPM & OEE)' },
    simpleSummary: {
      ar: 'حافظ على الماكينات بلا أعطال مفاجئة وارفع كفاءتها الكلية OEE عبر الصيانة السريعة والفحص الذاتي.',
      en: 'Prevent sudden breakdowns and maximize Overall Equipment Effectiveness (OEE).',
    },
    engineeringFormula: 'OEE = Availability × Performance × Quality',
    applianceExample: {
      ar: 'إصلاح مكبس صاج الميكروويف فور ظهور الشرار قبل توقف الخط بالكامل.',
      en: 'Rapidly servicing the microwave cavity press at the first spark before line stoppage.',
    },
    howToApplyInGame: {
      ar: 'اضغط على أي ماكينة تطلع شرار وأصب المنطقة الخضراء في لعبة التوقيت TPM!',
      en: 'Tap sparking machines and hit the green zone in the TPM Timing-Bar mini-game!',
    },
    practiceChapterId: 'ch08_tpm_sparks',
  },
  {
    id: 'kanban_pull',
    code: 'KBN',
    name: { ar: 'نظام السحب Kanban وقانون ليتل', en: 'Kanban Pull & Little’s Law' },
    simpleSummary: {
      ar: 'لا تنتج إلا لما المحطة اللي بعدك تسحب منك! تحديد سقف المخزون (WIP Cap) يسرّع التسليم ويحرّر فلوسك.',
      en: 'Produce ONLY when downstream pulls! Capping WIP slashes Lead Time and unlocks cash.',
    },
    engineeringFormula: 'Lead Time = WIP / Throughput  (Little’s Law)',
    applianceExample: {
      ar: 'سوبرماركت بطاقات Kanban بين حقن البلاستيك وتجميع المبرد الصحراوي يمنع تكدس 50 هيكل في الممر.',
      en: 'A Kanban Supermarket between molding and cooler assembly stops 50 shells from flooding aisles.',
    },
    howToApplyInGame: {
      ar: 'اضغط "📦 ضبط Kanban" أثناء الوردية واضبط عدد بطاقات السحب في المنطقة الخضراء المثالية!',
      en: 'Hit "📦 Kanban Tuner" during a shift and dial the WIP Card Cap into the emerald sweet-spot!',
    },
    practiceChapterId: 'ch06_push_flood',
  },
  {
    id: 'five_whys_rc',
    code: '5-WHY',
    name: { ar: 'تحليل السبب الجذري 5 Whys واحترام الإنسان', en: '5 Whys Root Cause & Respect for People' },
    simpleSummary: {
      ar: 'اسأل "لماذا؟" حتى تصل للسبب الحقيقي في العملية أو الماكينة — لا تكتفِ بإلقاء اللوم على العامل!',
      en: 'Ask "Why?" until you expose the true process fault—never stop at blaming the operator!',
    },
    engineeringFormula: 'Symptom → Process Cause → Systemic Root Cause → Countermeasure',
    applianceExample: {
      ar: 'عيب حشوة باب الميكروويف لم يكن إهمال عامل بل انسداد فلتر منظم ضغط الهواء!',
      en: 'Microwave door seal gaps weren’t operator error—they came from a clogged air pressure regulator!',
    },
    howToApplyInGame: {
      ar: 'اضغط "🔍 تحقيق 5 Whys" على أرض المصنع وحل القضية بدون الوقوع في فخ لوم العامل!',
      en: 'Tap "🔍 5 Whys Detective" on the floor and crack the case without falling for blame traps!',
    },
    practiceChapterId: 'ch07_heijunka_mix',
  },
  {
    id: 'six_sigma_spc',
    code: '6σ SPC',
    name: { ar: 'ستة سيجما والتحكم الإحصائي (Six Sigma & SPC)', en: 'Six Sigma DMAIC, SPC & Cpk' },
    simpleSummary: {
      ar: 'فرّق بين التذبذب الطبيعي (لا تعبث به!) والسبب الخاص خارج حدود التحكم (تدخّل فوراً!) لرفع الجودة فوق 99%.',
      en: 'Ignore natural noise (no Tampering!) and strike ONLY Special-Cause outliers outside UCL/LCL.',
    },
    engineeringFormula: 'Cpk = min((USL − μ) / 3σ,  (μ − LSL) / 3σ)',
    applianceExample: {
      ar: 'مراقبة خلوص باب الميكروويف (±0.05 مم) ومنع الفنيين من تحريك البرغي عشوائياً.',
      en: 'Monitoring microwave door clearance (±0.05mm) and stopping random dial tampering.',
    },
    howToApplyInGame: {
      ar: 'اضغط "📈 معايرة SPC" واصطد النقاط الحمراء خارج حدود التحكم فقط دون لمس النقاط الخضراء!',
      en: 'Hit "📈 SPC Calibrate" and tap ONLY red outliers outside UCL/LCL without tampering!',
    },
    practiceChapterId: 'ch09_six_sigma_drift',
  },
];
