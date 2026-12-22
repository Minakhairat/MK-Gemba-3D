import type { PlantDefinition } from '../types/mission';

export const PLANTS: PlantDefinition[] = [
  {
    id: 'desert_cooler_plant',
    code: '01',
    name: {
      ar: 'مصنع المبرد الصحراوي',
      en: 'Desert Air Cooler Plant',
    },
    subtitle: {
      ar: 'أساسيات اللين، 5S، خريطة الحركة، وخلية U-Cell',
      en: 'Lean Foundations, 5S, Spaghetti AR & U-Cell Flow',
    },
    plannedMissionCount: 10,
    accentColor: '#DC2626',
    roadmapPreview: [
      { ar: 'م01: فوضى عنبر المبرد (5S + Spaghetti)', en: 'M01: Cooler Bay Chaos (5S + Spaghetti)' },
      { ar: 'م03: تحويل التجميع لخلية U-Cell', en: 'M03: U-Cell Cellular Redesign' },
      { ar: 'م04: تبديل قالب حقن الخزان (SMED)', en: 'M04: Tank Injection Mold SMED' },
    ],
  },
  {
    id: 'microwave_plant',
    code: '02',
    name: {
      ar: 'مصنع الميكروويف',
      en: 'Microwave Oven Plant',
    },
    subtitle: {
      ar: 'عنق الزجاجة، Yamazumi، 5 Whys، وPoka-Yoke',
      en: 'Bottlenecks, Yamazumi, 5 Whys & Poka-Yoke',
    },
    plannedMissionCount: 10,
    accentColor: '#EF4444',
    roadmapPreview: [
      { ar: 'م02: كسر عنق الزجاجة وعيب الحشوة', en: 'M02: Bottleneck & Door Gasket Poka-Yoke' },
      { ar: 'م05: تغيير قالب كبس الصاج السريع (SMED)', en: 'M05: Sheet-Metal Press SMED' },
      { ar: 'م06: اختبار السلامة الكهربائية والجيدوكا', en: 'M06: Hi-Pot Safety & Jidoka Andon' },
    ],
  },
  {
    id: 'mixed_model_plant',
    code: '03',
    name: {
      ar: 'خط الموديلات المختلطة',
      en: 'Mixed-Model Heijunka Line',
    },
    subtitle: {
      ar: 'نظام السحب Pull، Kanban، وتسطيح الإنتاج',
      en: 'Pull System, Kanban Supermarkets & Heijunka',
    },
    plannedMissionCount: 8,
    accentColor: '#F59E0B',
    roadmapPreview: [
      { ar: 'إيقاف فيضان الدفع Push → Pull', en: 'Stop the Push Flood → Kanban Pull' },
      { ar: 'صندوق Heijunka لموديلات 45L/65L/80L', en: 'Heijunka Box for 45L/65L/80L Models' },
    ],
  },
  {
    id: 'warehouse_mrp_hub',
    code: '04',
    name: {
      ar: 'المخازن والتخطيط MRP',
      en: 'Warehouse & MRP Planning Hub',
    },
    subtitle: {
      ar: 'شجرة المكونات BOM، EOQ، وموسمية الصيف',
      en: 'BOM Explosion, EOQ, Safety Stock & Summer S&OP',
    },
    plannedMissionCount: 6,
    accentColor: '#3B82F6',
    roadmapPreview: [
      { ar: 'تخطيط ذروة صيف المبرد الصحراوي', en: 'Desert Cooler Summer Peak S&OP' },
      { ar: 'كسر تأثير السوط ومخزون الأمان', en: 'Bullwhip Effect & Safety Stock' },
    ],
  },
  {
    id: 'crisis_six_sigma_lab',
    code: '05',
    name: {
      ar: 'معمل الأزمات ومهمات مخصصة',
      en: 'Six Sigma Lab & Custom Missions',
    },
    subtitle: {
      ar: 'مخططات SPC، قدرة العملية Cpk، واستيراد .JSON',
      en: 'SPC Control Charts, Cpk & Unlimited .JSON Missions',
    },
    plannedMissionCount: 8,
    accentColor: '#10B981',
    roadmapPreview: [
      { ar: 'رفع Cpk لأبعاد باب الميكروويف', en: 'Raising Cpk on Microwave Cavity Fit' },
      { ar: 'استيراد مهمات المصانع الحقيقية (.JSON)', en: 'Import Custom Factory Scenarios (.JSON)' },
    ],
  },
];
