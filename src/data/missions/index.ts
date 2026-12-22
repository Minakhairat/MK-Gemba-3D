import type { MissionSchema } from '../../types/mission';
import { MISSION_01_COOLER_5S } from './mission01_cooler_5s';
import { MISSION_02_MICROWAVE_BOTTLENECK } from './mission02_microwave_bottleneck';

export const BUILTIN_MISSIONS: MissionSchema[] = [
  MISSION_01_COOLER_5S,
  MISSION_02_MICROWAVE_BOTTLENECK,
];

/**
 * Validates any externally imported `.gemba.json` mission file so instructors
 * and industrial engineers can author unlimited new missions safely.
 */
export function validateCustomMission(raw: unknown): {
  valid: boolean;
  mission?: MissionSchema;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Root payload must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== '1.0') {
    return { valid: false, error: 'schemaVersion must be "1.0".' };
  }
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    return { valid: false, error: 'Missing mission "id".' };
  }
  if (!obj.title || typeof obj.title !== 'object') {
    return { valid: false, error: 'Missing bilingual "title" object ({ ar, en }).' };
  }
  if (!Array.isArray(obj.stations) || obj.stations.length === 0) {
    return { valid: false, error: 'Mission must include at least 1 station.' };
  }
  if (!obj.shiftConfig || typeof obj.shiftConfig !== 'object') {
    return { valid: false, error: 'Missing "shiftConfig".' };
  }
  const sc = obj.shiftConfig as Record<string, unknown>;
  if (typeof sc.availableSeconds !== 'number' || typeof sc.customerDemandUnits !== 'number' || sc.customerDemandUnits <= 0) {
    return { valid: false, error: 'shiftConfig requires valid availableSeconds and customerDemandUnits > 0.' };
  }

  const mission: MissionSchema = {
    ...(obj as unknown as MissionSchema),
    isCustom: true,
    clutterItems: Array.isArray(obj.clutterItems) ? (obj.clutterItems as MissionSchema['clutterItems']) : [],
    evidenceCards: Array.isArray(obj.evidenceCards) ? (obj.evidenceCards as MissionSchema['evidenceCards']) : [],
    interviews: Array.isArray(obj.interviews) ? (obj.interviews as MissionSchema['interviews']) : [],
    fiveWhys: Array.isArray(obj.fiveWhys) ? (obj.fiveWhys as MissionSchema['fiveWhys']) : [],
    spaghettiPaths: Array.isArray(obj.spaghettiPaths) ? (obj.spaghettiPaths as MissionSchema['spaghettiPaths']) : [],
    objectives: Array.isArray(obj.objectives) ? (obj.objectives as MissionSchema['objectives']) : [],
    radioComms: Array.isArray(obj.radioComms) ? (obj.radioComms as MissionSchema['radioComms']) : [],
  };

  return { valid: true, mission };
}

export function createSampleMissionTemplate(): MissionSchema {
  return {
    ...MISSION_01_COOLER_5S,
    id: `custom_mission_${Date.now()}`,
    code: 'CUSTOM-01',
    order: 99,
    plantId: 'crisis_six_sigma_lab',
    title: {
      ar: 'مهمة مخصصة: تحسين خط أجهزة منزلية جديد',
      en: 'Custom Mission: Home Appliance Line Kaizen',
    },
    isCustom: true,
  };
}
