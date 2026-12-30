import "dotenv/config"

import { eq, ilike } from "drizzle-orm"

import db from "../db"
import {
  Exercise,
  ProgressionTrack,
  ProgressionTrackExercise,
  type ExerciseEquipmentValue,
  type ExerciseMovementPatternValue,
  type ExerciseMovementRoleValue,
  type ExerciseMuscleGroupValue,
  type ExercisePlaneOfMotionValue,
  type ExerciseSupportValue,
} from "../db/schema"
import { createExercise, updateExercise } from "../models/exercise.server"

type SystemExercise = {
  name: string
  description: string
  muscleGroup: ExerciseMuscleGroupValue
  planeOfMotion: ExercisePlaneOfMotionValue
  support: ExerciseSupportValue
  equipment: ExerciseEquipmentValue
  movementRole?: ExerciseMovementRoleValue
  movementPattern?: ExerciseMovementPatternValue
  isBaseline?: boolean
  tags?: string[]
}

type DerivedTaxonomy = {
  movementRole: ExerciseMovementRoleValue
  movementPattern: ExerciseMovementPatternValue
  isBaseline: boolean
  tags: string[]
}

/** Map CFSC description prefixes into structured taxonomy fields. */
function deriveTaxonomyFromDescription(
  description: string,
  planeOfMotion: ExercisePlaneOfMotionValue
): DerivedTaxonomy {
  const isBaseline = /—\s*baseline/i.test(description)
  const head = description.split("—")[0]?.trim() ?? description
  const lower = head.toLowerCase()
  const tags: string[] = []

  if (planeOfMotion === "transverse" || /rotat|side toss|chop|anti-rotation/i.test(lower)) {
    tags.push("rotational")
  }
  if (/hip|hinge|bridge|sldl|swing/i.test(lower)) {
    tags.push("hip_mobility")
  }
  if (/shoulder|press|get up|wall slide|floor slide/i.test(lower)) {
    tags.push("shoulder_mobility")
  }
  if (/core|anti-|plank|carry|chop|toss/i.test(lower) || planeOfMotion === "transverse") {
    tags.push("core_emphasis")
  }
  if (/golf|rotational|side toss|chop|landmine/i.test(lower) || planeOfMotion === "transverse") {
    tags.push("golf")
  }

  if (/^power/i.test(head) || /ladder drills/i.test(lower)) {
    if (/ladder/i.test(lower)) {
      return { movementRole: "power", movementPattern: "ladder", isBaseline, tags }
    }
    return { movementRole: "power", movementPattern: "plyometric", isBaseline, tags }
  }

  if (/motor control/i.test(lower)) {
    return { movementRole: "prep", movementPattern: "motor_control", isBaseline, tags }
  }

  if (/mobility|foam roll/i.test(lower)) {
    return { movementRole: "prep", movementPattern: "mobility", isBaseline, tags }
  }

  if (/anti-lateral/i.test(lower)) {
    return {
      movementRole: "strength",
      movementPattern: "anti_lateral_flexion",
      isBaseline,
      tags,
    }
  }
  if (/anti-rotation/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "anti_rotation", isBaseline, tags }
  }
  if (/anti-extension/i.test(lower) && /carry/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "carry", isBaseline, tags }
  }
  if (/anti-extension/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "anti_extension", isBaseline, tags }
  }

  if (/horizontal press/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "horizontal_press", isBaseline, tags }
  }
  if (/vertical press/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "vertical_press", isBaseline, tags }
  }
  if (/horizontal pull/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "horizontal_pull", isBaseline, tags }
  }
  if (/vertical pull/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "vertical_pull", isBaseline, tags }
  }
  if (/knee dominant/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "knee_dominant", isBaseline, tags }
  }
  if (/hip dominant/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "hip_dominant", isBaseline, tags }
  }
  if (/cardio/i.test(lower)) {
    return { movementRole: "cardio", movementPattern: "cardio", isBaseline, tags }
  }
  if (/arms|curl|tricep|bicep/i.test(lower)) {
    return { movementRole: "strength", movementPattern: "arms", isBaseline, tags }
  }

  return { movementRole: "strength", movementPattern: "other", isBaseline, tags }
}

function withTaxonomy(exercise: SystemExercise): SystemExercise & DerivedTaxonomy {
  const derived = deriveTaxonomyFromDescription(
    exercise.description,
    exercise.planeOfMotion
  )
  return {
    ...exercise,
    movementRole: exercise.movementRole ?? derived.movementRole,
    movementPattern: exercise.movementPattern ?? derived.movementPattern,
    isBaseline:
      exercise.isBaseline ??
      (derived.isBaseline || TRACK_BASELINE_NAMES.has(exercise.name)),
    tags: exercise.tags ?? derived.tags,
  }
}

/**
 * Exercises from CFSC Level-1 Progressions and Regressions Sheet (Updated March 2023).
 * Schema fields (plane/support/muscle/equipment) are best-effort mappings for review.
 */
const SYSTEM_EXERCISES: SystemExercise[] = [
  // Power
  { name: "Shuttle Jump", description: "Power", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "Drop Squat", description: "Power", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Box Jump", description: "Power — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "plyo_box" },
  { name: "Jump Squat w/ Stick", description: "Power", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "Continuous Jump Squat", description: "Power", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "Medball or Weighted Vest Jump Squat", description: "Power", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "medicine_ball" },
  { name: "Toe Touch Progression", description: "Power / Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Hip Hinge Patterning", description: "Power / Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "KB Deadlift", description: "Power / Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "kettlebell" },
  { name: "KB Swing", description: "Power / Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "kettlebell" },
  { name: "TK (No Hinge) Chest Pass", description: "Power", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "medicine_ball" },
  { name: "TK Dynamic Chest Pass", description: "Power — baseline", muscleGroup: "chest", planeOfMotion: "sagittal", support: "dynamic", equipment: "medicine_ball" },
  { name: "Standing Chest Pass", description: "Power", muscleGroup: "chest", planeOfMotion: "sagittal", support: "dynamic", equipment: "medicine_ball" },
  { name: "2-Point Chest Pass", description: "Power", muscleGroup: "chest", planeOfMotion: "sagittal", support: "dynamic", equipment: "medicine_ball" },
  { name: "Sprint Start Chest Pass", description: "Power", muscleGroup: "chest", planeOfMotion: "sagittal", support: "dynamic", equipment: "medicine_ball" },
  { name: "Alternating Single Leg Balance Holds", description: "Power", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "bodyweight" },
  { name: "Single Leg Drop Squat", description: "Power", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Single Leg Lateral Bound w/ Stick", description: "Power — baseline", muscleGroup: "legs", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },
  { name: "Lateral Bound @ 45 degrees w/ Stick", description: "Power", muscleGroup: "legs", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },
  { name: "Lateral Bound @ a 45 w/ Mini-bounce", description: "Power", muscleGroup: "legs", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },
  { name: "Continuous Lateral Bound @ a 45", description: "Power", muscleGroup: "legs", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },
  { name: "1/2 Kneeling Side Toss", description: "Power — baseline", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "medicine_ball" },
  { name: "Standing Side Toss", description: "Power", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "medicine_ball" },
  { name: "Stepping Side Toss", description: "Power", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "medicine_ball" },
  { name: "Lateral Bound Side Toss", description: "Power", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "medicine_ball" },
  { name: "Shuffle or Crossover Side Toss", description: "Power", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "medicine_ball" },

  // Ladder Drills
  { name: "Shuffle Wide + Stick F/B", description: "Ladder Drills — Phase 1", muscleGroup: "legs", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },
  { name: "Cross In Front F/B", description: "Ladder Drills — Phase 1", muscleGroup: "legs", planeOfMotion: "transverse", support: "dynamic", equipment: "bodyweight" },
  { name: "Cross Behind F/B", description: "Ladder Drills — Phase 1", muscleGroup: "legs", planeOfMotion: "transverse", support: "dynamic", equipment: "bodyweight" },
  { name: "In-In-Out-Out F/B", description: "Ladder Drills — Phase 1", muscleGroup: "legs", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },
  { name: "Scissors R/L", description: "Ladder Drills — Phase 1", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },

  // Motor Control
  { name: "Breath Practice", description: "Motor Control — baseline", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Supine Floor Slides w/ Exhale", description: "Motor Control — baseline", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Seated Wall Slides", description: "Motor Control", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Pressing Progressions", description: "Motor Control", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Supine Banded Hip Flexion Holds", description: "Motor Control — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "resistance_band" },
  { name: "Straight Arm Plank Slider Hip Flexion", description: "Motor Control", muscleGroup: "core", planeOfMotion: "sagittal", support: "unilateral", equipment: "glider" },
  { name: "1/2 Kneeling Hip Flexion Holds", description: "Motor Control", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Wall Drills & Sled Push", description: "Motor Control", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "sled" },
  { name: "Skip & Sprint Progressions", description: "Motor Control", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "Supported Leg Lower", description: "Motor Control — baseline", muscleGroup: "core", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Unsupported Leg Lower", description: "Motor Control", muscleGroup: "core", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Sandbag OH Reaching Leg Lower", description: "Motor Control", muscleGroup: "core", planeOfMotion: "sagittal", support: "unilateral", equipment: "sandbag" },
  { name: "SLDL Patterning", description: "Motor Control", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "2-Leg Bridge", description: "Motor Control / Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "1-Leg Bridge", description: "Motor Control / Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Leg Curl and Bridging Progressions", description: "Motor Control", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Opposite Arm & Leg Reach", description: "Motor Control", muscleGroup: "core", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "6-Point Forward Bear Crawl", description: "Motor Control — baseline", muscleGroup: "core", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "4-Point Forward Bear Crawl", description: "Motor Control", muscleGroup: "core", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "4-Point Lateral Bear Crawl", description: "Motor Control", muscleGroup: "core", planeOfMotion: "frontal", support: "dynamic", equipment: "bodyweight" },

  // Anti-Extension / Rotation
  { name: "Straight Arm Plank", description: "Anti-Extension/Rotation / Horizontal Press", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Straight Arm Clock Plank", description: "Anti-Extension/Rotation — baseline", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "bodyweight" },
  { name: "Straight Arm Plank Taps or Reach", description: "Anti-Extension/Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "bodyweight" },
  { name: "Straight Arm Sandbag Pull Through", description: "Anti-Extension/Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "sandbag" },

  // Anti-Lateral Flexion
  { name: "Short Lever Side Plank", description: "Anti-Lateral Flexion", muscleGroup: "core", planeOfMotion: "frontal", support: "unilateral", equipment: "bodyweight" },
  { name: "Side Plank", description: "Anti-Lateral Flexion — baseline", muscleGroup: "core", planeOfMotion: "frontal", support: "unilateral", equipment: "bodyweight" },
  { name: "Side Plank Row", description: "Anti-Lateral Flexion", muscleGroup: "core", planeOfMotion: "frontal", support: "unilateral", equipment: "dumbbell" },
  { name: "Feet Elevated Side Plank", description: "Anti-Lateral Flexion", muscleGroup: "core", planeOfMotion: "frontal", support: "unilateral", equipment: "bodyweight" },
  { name: "Side Plank w/ Adduction", description: "Anti-Lateral Flexion", muscleGroup: "core", planeOfMotion: "frontal", support: "unilateral", equipment: "bodyweight" },

  // Anti-Rotation
  { name: "TK Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "cable" },
  { name: "1/2 Kneeling Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },
  { name: "Iso Split Squat Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },
  { name: "Standing Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "cable" },
  { name: "SL Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },
  { name: "Tall Kneeling Chop/Lift", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "cable" },
  { name: "1/2 Kneeling Inline Chop/Lift", description: "Anti-Rotation — baseline", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },
  { name: "Iso Split Squat Inline Chop/Lift", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },
  { name: "Standing Static Chop/Lift", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "cable" },
  { name: "Dynamic Chop/Lift", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "cable" },
  { name: "TK Push/Pull", description: "Anti-Rotation — baseline", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "cable" },
  { name: "1/2 Kneeling Push/Pull", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },
  { name: "Standing Push/Pull", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "cable" },
  { name: "Dynamic Push/Pull", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "cable" },
  { name: "TK Landmine Anti-Rotation", description: "Anti-Rotation — baseline", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "landmine" },
  { name: "1/2 Kneeling Landmine Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "landmine" },
  { name: "Standing Landmine Anti-Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "bilateral", equipment: "landmine" },
  { name: "Standing Landmine w/ Rotation", description: "Anti-Rotation", muscleGroup: "core", planeOfMotion: "transverse", support: "dynamic", equipment: "landmine" },

  // Anti-Extension
  { name: "Elbows Elevated Front Plank", description: "Anti-Extension", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Front Plank", description: "Anti-Extension — baseline", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Feet Elevated Front Plank", description: "Anti-Extension", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Body Saw", description: "Anti-Extension", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "glider" },
  { name: "Ring Fallout", description: "Anti-Extension — baseline", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "rings" },
  { name: "Stability Ball Rollout", description: "Anti-Extension", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "stability_ball" },
  { name: "Wheel Rollout", description: "Anti-Extension", muscleGroup: "core", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Goblet Carry", description: "Anti-Extension (Carry) — baseline", muscleGroup: "core", planeOfMotion: "sagittal", support: "dynamic", equipment: "kettlebell" },
  { name: "Farmer Carry", description: "Anti-Extension (Carry)", muscleGroup: "core", planeOfMotion: "sagittal", support: "dynamic", equipment: "dumbbell" },
  { name: "Suitcase Carry", description: "Anti-Extension (Carry)", muscleGroup: "core", planeOfMotion: "frontal", support: "dynamic", equipment: "dumbbell" },
  { name: "Waiters Carry Bottoms Up", description: "Anti-Extension (Carry)", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "dynamic", equipment: "kettlebell" },
  { name: "Overhead Carry", description: "Anti-Extension (Carry)", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "dynamic", equipment: "kettlebell" },

  // Horizontal Press
  { name: "Hands Elevated Push Up", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Push Up", description: "Horizontal Press — baseline", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Feet Elevated Push Up", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Weighted Push Up", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Ring or Bosu Push Up", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "rings" },
  { name: "DB Bench Press", description: "Horizontal Press — baseline", muscleGroup: "chest", planeOfMotion: "sagittal", support: "bilateral", equipment: "dumbbell" },
  { name: "Alt DB Bench Press", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },
  { name: "One Arm DB Bench", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },
  { name: "TK One Arm Cable Press", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "1/2 Kneeling Inline Press", description: "Horizontal Press — baseline", muscleGroup: "chest", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Iso Split Squat Inline Press", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Standing One Arm Cable Press", description: "Horizontal Press", muscleGroup: "chest", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },

  // Vertical Press
  { name: "1/2 Kneeling Landmine Press", description: "Vertical Press — baseline", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "unilateral", equipment: "landmine" },
  { name: "1/2 Kneeling KB/DB Alt Press", description: "Vertical Press", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "1/2 Kneeling One Arm KB/DB Press", description: "Vertical Press", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "Standing Alt KB/DB Press", description: "Vertical Press", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "Standing One Arm KB/DB Press", description: "Vertical Press", muscleGroup: "shoulders", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "1/4 Get Up No Weight", description: "Vertical Press (Get Up)", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "bodyweight" },
  { name: "1/2 Get Up No Weight", description: "Vertical Press (Get Up) — baseline", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "bodyweight" },
  { name: "1/2 Get Up w/ Weight", description: "Vertical Press (Get Up)", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "kettlebell" },
  { name: "3/4 Get Up w/ Weight", description: "Vertical Press (Get Up)", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "kettlebell" },
  { name: "Full Get Up w/ Weight", description: "Vertical Press (Get Up)", muscleGroup: "core", planeOfMotion: "transverse", support: "unilateral", equipment: "kettlebell" },

  // Horizontal Pull
  { name: "Ring Row", description: "Horizontal Pull — baseline", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "rings" },
  { name: "Feet Elevated Ring Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "rings" },
  { name: "Weighted Vest Ring Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "rings" },
  { name: "1/2 Kneeling One Arm Cable Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Bench Straddle (Supported) DB Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },
  { name: "DB Row", description: "Horizontal Pull — baseline", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },
  { name: "1/2 Kneeling 1-Arm Cable Row", description: "Horizontal Pull — baseline", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Iso Split Squat 1-Arm Cable Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Standing 1-Arm Cable Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Standing 1-Arm 1-Leg Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Dynamic 1-Arm 1-Leg Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "dynamic", equipment: "cable" },
  { name: "Rotational Row", description: "Horizontal Pull", muscleGroup: "back", planeOfMotion: "transverse", support: "unilateral", equipment: "cable" },

  // Vertical Pull
  { name: "Cable X-Pulldown (or Lat Pulldown)", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "cable" },
  { name: "Chin Up Eccentrics (on Rings or Bar)", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "rings" },
  { name: "Chin Up Band Assisted", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "resistance_band" },
  { name: "Chin Up", description: "Vertical Pull — baseline", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Weighted Chin Up", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Pull Up", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Weighted Pull Up", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Cable X-Pulldown", description: "Vertical Pull — baseline", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "cable" },
  { name: "Iso Alt Cable X-Pulldown", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "cable" },
  { name: "Cable X-Pulldown w/ Tricep Extension", description: "Vertical Pull", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "cable" },

  // Knee Dominant
  { name: "Assisted (Supported) Split Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Split Squat Hold", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Split Squat", description: "Knee Dominant / Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Goblet Split Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "2 KB/DB Split Squat", description: "Knee Dominant (or progress to RFESS)", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "5 Second Eccentric RFE Split Squat", description: "Knee Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Goblet RFE Split Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "2 DB RFE Split Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },
  { name: "U-Bar RFE Split Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "barbell" },
  { name: "Heels Elevated Squat to a Parallel Box", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "plyo_box" },
  { name: "Medball Reaching Squat to a Parallel Box", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "medicine_ball" },
  { name: "Goblet Squat to a Parallel Box", description: "Knee Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "kettlebell" },
  { name: "2 KB Goblet Squat to a Parallel Box", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "kettlebell" },
  { name: "Front Squat to a Parallel Box", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "barbell" },
  { name: "BW Lateral Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "bodyweight" },
  { name: "Medball Reaching Lateral Squat", description: "Knee Dominant — baseline", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "medicine_ball" },
  { name: "Goblet Lateral Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "kettlebell" },
  { name: "1 or 2 DB Lateral Squat", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "dumbbell" },
  { name: "1 or 2 DB Lateral Lunge", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "dumbbell" },
  { name: "BW Squat Matrix", description: "Knee Dominant — baseline (split/lateral/rotational squat + toe touch to squat)", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "BW Lunge Matrix", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight" },
  { name: "Medball Reaching Lunge Matrix", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "medicine_ball" },
  { name: "Heel Elevated Sumo Squat Hold", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Sumo Squat Holds", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Sumo Squat Pressout", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "medicine_ball" },
  { name: "Sumo Squat Curl Press", description: "Knee Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "dumbbell" },

  // Hip Dominant
  { name: "Assisted (Supported) SLDL", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Cross Reaching SLDL", description: "Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Medball Reaching SLDL", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "medicine_ball" },
  { name: "1 KB/DB SLDL", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "2 KB/DB SLDL", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "U-Bar or Barbell SLDL", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "barbell" },
  { name: "Shoulders Elevated 2-Leg Bridge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "bodyweight" },
  { name: "Shoulders Elevated 1-Leg Bridge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Shoulder Elevated 1 or 2-Leg Bridge w/ Sandbag", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "sandbag" },
  { name: "Slider 2-Leg Bridge Leg Curl (Eccentric Only)", description: "Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "glider" },
  { name: "Slider 2-Leg Bridge Leg Curls", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "glider" },
  { name: "1-Leg Bridge Slider Leg Curl (Eccentric Only)", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "glider" },
  { name: "1-Leg Bridge Slider Leg Curls", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "glider" },
  { name: "BW Slider Reverse Lunge", description: "Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "glider" },
  { name: "Goblet Slider Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "1 KB Slider Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "2 KB Slider Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "2 KB Rack Pos. Slider Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "BW Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Front Foot Elevated BW Reverse Lunge", description: "Hip Dominant — baseline", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "bodyweight" },
  { name: "Goblet Front Foot Elevated Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "kettlebell" },
  { name: "1 DB Front Foot Elevated Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },
  { name: "2 DB Front Foot Elevated Reverse Lunge", description: "Hip Dominant", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "dumbbell" },

  // Movement prep — mobility / foam rolling (catalog gaps)
  { name: "Foam Roll Glutes", description: "Mobility", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["hip_mobility"] },
  { name: "Foam Roll Hamstrings", description: "Mobility", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["hip_mobility"] },
  { name: "Foam Roll Calves", description: "Mobility", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["ankle_mobility"] },
  { name: "Foam Roll T-Spine", description: "Mobility — baseline", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["shoulder_mobility", "golf"] },
  { name: "Foam Roll Lats", description: "Mobility", muscleGroup: "back", planeOfMotion: "sagittal", support: "unilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["shoulder_mobility"] },
  { name: "Foam Roll Hip Flexors", description: "Mobility", muscleGroup: "legs", planeOfMotion: "sagittal", support: "unilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["hip_mobility"] },
  { name: "Foam Roll Quads", description: "Mobility", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["hip_mobility"] },
  { name: "Foam Roll Adductors", description: "Mobility", muscleGroup: "legs", planeOfMotion: "frontal", support: "unilateral", equipment: "foam_roller", movementRole: "prep", movementPattern: "mobility", tags: ["hip_mobility"] },

  // Arms (catalog gaps for arms-day splits)
  { name: "DB Bicep Curl", description: "Arms — baseline", muscleGroup: "arms", planeOfMotion: "sagittal", support: "bilateral", equipment: "dumbbell", movementRole: "strength", movementPattern: "arms", tags: [] },
  { name: "DB Hammer Curl", description: "Arms", muscleGroup: "arms", planeOfMotion: "sagittal", support: "bilateral", equipment: "dumbbell", movementRole: "strength", movementPattern: "arms", tags: [] },
  { name: "Cable Tricep Pushdown", description: "Arms — baseline", muscleGroup: "arms", planeOfMotion: "sagittal", support: "bilateral", equipment: "cable", movementRole: "strength", movementPattern: "arms", tags: [] },
  { name: "DB Overhead Tricep Extension", description: "Arms", muscleGroup: "arms", planeOfMotion: "sagittal", support: "bilateral", equipment: "dumbbell", movementRole: "strength", movementPattern: "arms", tags: [] },
  { name: "DB Lateral Raise", description: "Arms / Shoulders", muscleGroup: "shoulders", planeOfMotion: "frontal", support: "bilateral", equipment: "dumbbell", movementRole: "strength", movementPattern: "arms", tags: [] },

  // Cardio modalities
  { name: "Row Erg", description: "Cardio", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "rower", movementRole: "cardio", movementPattern: "cardio", tags: [] },
  { name: "Ski Erg", description: "Cardio", muscleGroup: "back", planeOfMotion: "sagittal", support: "bilateral", equipment: "ski_erg", movementRole: "cardio", movementPattern: "cardio", tags: [] },
  { name: "Air Bike", description: "Cardio", muscleGroup: "legs", planeOfMotion: "sagittal", support: "bilateral", equipment: "machine", movementRole: "cardio", movementPattern: "cardio", tags: [] },
  { name: "Treadmill Run / Walk", description: "Cardio", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "machine", movementRole: "cardio", movementPattern: "cardio", tags: [] },
  { name: "Zone 2 Cardio (Choice)", description: "Cardio", muscleGroup: "legs", planeOfMotion: "sagittal", support: "dynamic", equipment: "bodyweight", movementRole: "cardio", movementPattern: "cardio", tags: [] },
]

type SeedTrack = {
  slug: string
  name: string
  movementPattern: ExerciseMovementPatternValue
  /** Exercise name placed at level 0. */
  baseline: string
  /** Exercise names ordered easiest → hardest; levels step by 10 around the baseline. */
  exercises: string[]
}

const LEVEL_STEP = 10

/**
 * CFSC progression ladders. Each ladder's baseline is level 0; entries before it are
 * regressions (-10, -20, …) and entries after it are progressions (+10, +20, …).
 * An exercise may appear on more than one track.
 */
const PROGRESSION_TRACKS: SeedTrack[] = [
  // Power
  {
    slug: "box-jump",
    name: "Box Jump",
    movementPattern: "plyometric",
    baseline: "Box Jump",
    exercises: ["Shuttle Jump", "Drop Squat", "Box Jump", "Jump Squat w/ Stick", "Continuous Jump Squat", "Medball or Weighted Vest Jump Squat"],
  },
  {
    slug: "kb-swing",
    name: "KB Swing",
    movementPattern: "plyometric",
    baseline: "KB Deadlift",
    exercises: ["Toe Touch Progression", "Hip Hinge Patterning", "KB Deadlift", "KB Swing"],
  },
  {
    slug: "chest-pass",
    name: "Medball Chest Pass",
    movementPattern: "plyometric",
    baseline: "TK Dynamic Chest Pass",
    exercises: ["TK (No Hinge) Chest Pass", "TK Dynamic Chest Pass", "Standing Chest Pass", "2-Point Chest Pass", "Sprint Start Chest Pass"],
  },
  {
    slug: "lateral-bound",
    name: "Lateral Bound",
    movementPattern: "plyometric",
    baseline: "Single Leg Lateral Bound w/ Stick",
    exercises: ["Alternating Single Leg Balance Holds", "Single Leg Drop Squat", "Single Leg Lateral Bound w/ Stick", "Lateral Bound @ 45 degrees w/ Stick", "Lateral Bound @ a 45 w/ Mini-bounce", "Continuous Lateral Bound @ a 45"],
  },
  {
    slug: "side-toss",
    name: "Medball Side Toss",
    movementPattern: "plyometric",
    baseline: "1/2 Kneeling Side Toss",
    exercises: ["1/2 Kneeling Side Toss", "Standing Side Toss", "Stepping Side Toss", "Lateral Bound Side Toss", "Shuffle or Crossover Side Toss"],
  },

  // Motor control
  {
    slug: "floor-slide",
    name: "Floor Slide",
    movementPattern: "motor_control",
    baseline: "Supine Floor Slides w/ Exhale",
    exercises: ["Supine Floor Slides w/ Exhale", "Seated Wall Slides", "Pressing Progressions"],
  },
  {
    slug: "hip-flexion",
    name: "Hip Flexion",
    movementPattern: "motor_control",
    baseline: "Supine Banded Hip Flexion Holds",
    exercises: ["Supine Banded Hip Flexion Holds", "Straight Arm Plank Slider Hip Flexion", "1/2 Kneeling Hip Flexion Holds", "Wall Drills & Sled Push", "Skip & Sprint Progressions"],
  },
  {
    slug: "leg-lower",
    name: "Leg Lower",
    movementPattern: "motor_control",
    baseline: "Supported Leg Lower",
    exercises: ["Supported Leg Lower", "Unsupported Leg Lower", "Sandbag OH Reaching Leg Lower", "SLDL Patterning"],
  },
  {
    slug: "bridge-patterning",
    name: "Bridge Patterning",
    movementPattern: "motor_control",
    baseline: "2-Leg Bridge",
    exercises: ["2-Leg Bridge", "1-Leg Bridge", "Leg Curl and Bridging Progressions"],
  },
  {
    slug: "bear-crawl",
    name: "Bear Crawl",
    movementPattern: "motor_control",
    baseline: "6-Point Forward Bear Crawl",
    exercises: ["Opposite Arm & Leg Reach", "6-Point Forward Bear Crawl", "4-Point Forward Bear Crawl", "4-Point Lateral Bear Crawl"],
  },

  // Anti-extension / rotation
  {
    slug: "straight-arm-plank",
    name: "Straight Arm Plank",
    movementPattern: "anti_extension",
    baseline: "Straight Arm Clock Plank",
    exercises: ["Straight Arm Plank", "Straight Arm Clock Plank", "Straight Arm Plank Taps or Reach", "Straight Arm Sandbag Pull Through"],
  },
  {
    slug: "side-plank",
    name: "Side Plank",
    movementPattern: "anti_lateral_flexion",
    baseline: "Side Plank",
    exercises: ["Short Lever Side Plank", "Side Plank", "Side Plank Row", "Feet Elevated Side Plank", "Side Plank w/ Adduction"],
  },
  {
    slug: "pallof-press",
    name: "Anti-Rotation Press",
    movementPattern: "anti_rotation",
    baseline: "TK Anti-Rotation",
    exercises: ["TK Anti-Rotation", "1/2 Kneeling Anti-Rotation", "Iso Split Squat Anti-Rotation", "Standing Anti-Rotation", "SL Anti-Rotation"],
  },
  {
    slug: "chop-lift",
    name: "Chop/Lift",
    movementPattern: "anti_rotation",
    baseline: "1/2 Kneeling Inline Chop/Lift",
    exercises: ["Tall Kneeling Chop/Lift", "1/2 Kneeling Inline Chop/Lift", "Iso Split Squat Inline Chop/Lift", "Standing Static Chop/Lift", "Dynamic Chop/Lift"],
  },
  {
    slug: "push-pull",
    name: "Cable Push/Pull",
    movementPattern: "anti_rotation",
    baseline: "TK Push/Pull",
    exercises: ["TK Push/Pull", "1/2 Kneeling Push/Pull", "Standing Push/Pull", "Dynamic Push/Pull"],
  },
  {
    slug: "landmine-anti-rotation",
    name: "Landmine Anti-Rotation",
    movementPattern: "anti_rotation",
    baseline: "TK Landmine Anti-Rotation",
    exercises: ["TK Landmine Anti-Rotation", "1/2 Kneeling Landmine Anti-Rotation", "Standing Landmine Anti-Rotation", "Standing Landmine w/ Rotation"],
  },
  {
    slug: "front-plank",
    name: "Front Plank",
    movementPattern: "anti_extension",
    baseline: "Front Plank",
    exercises: ["Elbows Elevated Front Plank", "Front Plank", "Feet Elevated Front Plank", "Body Saw"],
  },
  {
    slug: "rollout",
    name: "Rollout",
    movementPattern: "anti_extension",
    baseline: "Ring Fallout",
    exercises: ["Ring Fallout", "Stability Ball Rollout", "Wheel Rollout"],
  },
  {
    slug: "carry",
    name: "Loaded Carry",
    movementPattern: "carry",
    baseline: "Goblet Carry",
    exercises: ["Goblet Carry", "Farmer Carry", "Suitcase Carry", "Waiters Carry Bottoms Up", "Overhead Carry"],
  },

  // Horizontal press
  {
    slug: "push-up",
    name: "Push Up",
    movementPattern: "horizontal_press",
    baseline: "Push Up",
    exercises: ["Straight Arm Plank", "Hands Elevated Push Up", "Push Up", "Feet Elevated Push Up", "Weighted Push Up", "Ring or Bosu Push Up"],
  },
  {
    slug: "db-bench-press",
    name: "DB Bench Press",
    movementPattern: "horizontal_press",
    baseline: "DB Bench Press",
    exercises: ["DB Bench Press", "Alt DB Bench Press", "One Arm DB Bench"],
  },
  {
    slug: "cable-press",
    name: "One Arm Cable Press",
    movementPattern: "horizontal_press",
    baseline: "1/2 Kneeling Inline Press",
    exercises: ["TK One Arm Cable Press", "1/2 Kneeling Inline Press", "Iso Split Squat Inline Press", "Standing One Arm Cable Press"],
  },

  // Vertical press
  {
    slug: "overhead-press",
    name: "Overhead Press",
    movementPattern: "vertical_press",
    baseline: "1/2 Kneeling Landmine Press",
    exercises: ["1/2 Kneeling Landmine Press", "1/2 Kneeling KB/DB Alt Press", "1/2 Kneeling One Arm KB/DB Press", "Standing Alt KB/DB Press", "Standing One Arm KB/DB Press"],
  },
  {
    slug: "get-up",
    name: "Get Up",
    movementPattern: "vertical_press",
    baseline: "1/2 Get Up No Weight",
    exercises: ["1/4 Get Up No Weight", "1/2 Get Up No Weight", "1/2 Get Up w/ Weight", "3/4 Get Up w/ Weight", "Full Get Up w/ Weight"],
  },

  // Horizontal pull
  {
    slug: "ring-row",
    name: "Ring Row",
    movementPattern: "horizontal_pull",
    baseline: "Ring Row",
    exercises: ["Ring Row", "Feet Elevated Ring Row", "Weighted Vest Ring Row"],
  },
  {
    slug: "db-row",
    name: "DB Row",
    movementPattern: "horizontal_pull",
    baseline: "DB Row",
    exercises: ["1/2 Kneeling 1-Arm Cable Row", "Ring Row", "Bench Straddle (Supported) DB Row", "DB Row"],
  },
  {
    slug: "cable-row",
    name: "One Arm Cable Row",
    movementPattern: "horizontal_pull",
    baseline: "1/2 Kneeling 1-Arm Cable Row",
    exercises: ["1/2 Kneeling 1-Arm Cable Row", "Iso Split Squat 1-Arm Cable Row", "Standing 1-Arm Cable Row", "Standing 1-Arm 1-Leg Row", "Dynamic 1-Arm 1-Leg Row", "Rotational Row"],
  },

  // Vertical pull
  {
    slug: "chin-up",
    name: "Chin Up",
    movementPattern: "vertical_pull",
    baseline: "Chin Up",
    exercises: ["Cable X-Pulldown (or Lat Pulldown)", "Chin Up Eccentrics (on Rings or Bar)", "Chin Up Band Assisted", "Chin Up", "Weighted Chin Up", "Pull Up", "Weighted Pull Up"],
  },
  {
    slug: "cable-pulldown",
    name: "Cable X-Pulldown",
    movementPattern: "vertical_pull",
    baseline: "Cable X-Pulldown",
    exercises: ["Cable X-Pulldown", "Iso Alt Cable X-Pulldown", "Cable X-Pulldown w/ Tricep Extension"],
  },

  // Knee dominant
  {
    slug: "split-squat",
    name: "Split Squat",
    movementPattern: "knee_dominant",
    baseline: "Split Squat",
    exercises: ["Assisted (Supported) Split Squat", "Split Squat Hold", "Split Squat", "Goblet Split Squat", "2 KB/DB Split Squat"],
  },
  {
    slug: "rfe-split-squat",
    name: "RFE Split Squat",
    movementPattern: "knee_dominant",
    baseline: "5 Second Eccentric RFE Split Squat",
    exercises: ["5 Second Eccentric RFE Split Squat", "Goblet RFE Split Squat", "2 DB RFE Split Squat", "U-Bar RFE Split Squat"],
  },
  {
    slug: "box-squat",
    name: "Squat to Box",
    movementPattern: "knee_dominant",
    baseline: "Goblet Squat to a Parallel Box",
    exercises: ["Heels Elevated Squat to a Parallel Box", "Medball Reaching Squat to a Parallel Box", "Goblet Squat to a Parallel Box", "2 KB Goblet Squat to a Parallel Box", "Front Squat to a Parallel Box"],
  },
  {
    slug: "lateral-squat",
    name: "Lateral Squat",
    movementPattern: "knee_dominant",
    baseline: "Medball Reaching Lateral Squat",
    exercises: ["BW Lateral Squat", "Medball Reaching Lateral Squat", "Goblet Lateral Squat", "1 or 2 DB Lateral Squat", "1 or 2 DB Lateral Lunge"],
  },
  {
    slug: "squat-matrix",
    name: "Squat / Lunge Matrix",
    movementPattern: "knee_dominant",
    baseline: "BW Squat Matrix",
    exercises: ["BW Squat Matrix", "BW Lunge Matrix", "Medball Reaching Lunge Matrix"],
  },
  {
    slug: "sumo-squat",
    name: "Sumo Squat",
    movementPattern: "knee_dominant",
    baseline: "Sumo Squat Holds",
    exercises: ["Heel Elevated Sumo Squat Hold", "Sumo Squat Holds", "Sumo Squat Pressout", "Sumo Squat Curl Press"],
  },

  // Hip dominant
  {
    slug: "sldl",
    name: "Single Leg Deadlift",
    movementPattern: "hip_dominant",
    baseline: "Cross Reaching SLDL",
    exercises: ["Assisted (Supported) SLDL", "Cross Reaching SLDL", "Medball Reaching SLDL", "1 KB/DB SLDL", "2 KB/DB SLDL", "U-Bar or Barbell SLDL"],
  },
  {
    slug: "hip-bridge",
    name: "Hip Bridge",
    movementPattern: "hip_dominant",
    baseline: "2-Leg Bridge",
    exercises: ["2-Leg Bridge", "1-Leg Bridge", "Shoulders Elevated 2-Leg Bridge", "Shoulders Elevated 1-Leg Bridge", "Shoulder Elevated 1 or 2-Leg Bridge w/ Sandbag"],
  },
  {
    slug: "slider-leg-curl",
    name: "Slider Leg Curl",
    movementPattern: "hip_dominant",
    baseline: "Slider 2-Leg Bridge Leg Curl (Eccentric Only)",
    exercises: ["Slider 2-Leg Bridge Leg Curl (Eccentric Only)", "Slider 2-Leg Bridge Leg Curls", "1-Leg Bridge Slider Leg Curl (Eccentric Only)", "1-Leg Bridge Slider Leg Curls"],
  },
  {
    slug: "slider-reverse-lunge",
    name: "Slider Reverse Lunge",
    movementPattern: "hip_dominant",
    baseline: "BW Slider Reverse Lunge",
    exercises: ["Split Squat","BW Slider Reverse Lunge", "Goblet Slider Reverse Lunge", "1 KB Slider Reverse Lunge", "2 KB Slider Reverse Lunge", "2 KB Rack Pos. Slider Reverse Lunge"],
  },
  {
    slug: "ffe-reverse-lunge",
    name: "Front Foot Elevated Reverse Lunge",
    movementPattern: "hip_dominant",
    baseline: "Front Foot Elevated BW Reverse Lunge",
    exercises: ["Split Squat", "BW Reverse Lunge", "Front Foot Elevated BW Reverse Lunge", "Goblet Front Foot Elevated Reverse Lunge", "1 DB Front Foot Elevated Reverse Lunge", "2 DB Front Foot Elevated Reverse Lunge"],
  },
]

const TRACK_BASELINE_NAMES = new Set(PROGRESSION_TRACKS.map((track) => track.baseline))

function trackLevels(track: SeedTrack): Array<{ name: string; level: number }> {
  const baselineIndex = track.exercises.indexOf(track.baseline)
  return track.exercises.map((name, index) => ({
    name,
    level: (index - baselineIndex) * LEVEL_STEP,
  }))
}

/** Fail fast on typos so a bad track never half-seeds. */
function validateTracks() {
  const exerciseNames = new Set(SYSTEM_EXERCISES.map((exercise) => exercise.name))
  const slugs = new Set<string>()
  const errors: string[] = []

  for (const track of PROGRESSION_TRACKS) {
    if (slugs.has(track.slug)) errors.push(`duplicate track slug "${track.slug}"`)
    slugs.add(track.slug)

    if (!track.exercises.includes(track.baseline)) {
      errors.push(`track "${track.slug}" baseline "${track.baseline}" is not in its exercise list`)
    }
    if (new Set(track.exercises).size !== track.exercises.length) {
      errors.push(`track "${track.slug}" lists an exercise more than once`)
    }
    for (const name of track.exercises) {
      if (!exerciseNames.has(name)) {
        errors.push(`track "${track.slug}" references unknown exercise "${name}"`)
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid PROGRESSION_TRACKS:\n  ${errors.join("\n  ")}`)
  }
}

async function seedProgressionTracks(
  exerciseIds: Map<string, string>,
  dryRun: boolean
) {
  let tracksCreated = 0
  let tracksUpdated = 0
  let tracksUnchanged = 0

  for (const track of PROGRESSION_TRACKS) {
    const levels = trackLevels(track)
    const [existing] = await db
      .select()
      .from(ProgressionTrack)
      .where(eq(ProgressionTrack.slug, track.slug))
      .limit(1)

    const existingEntries = existing
      ? await db
          .select({
            exerciseId: ProgressionTrackExercise.exerciseId,
            level: ProgressionTrackExercise.level,
          })
          .from(ProgressionTrackExercise)
          .where(eq(ProgressionTrackExercise.trackId, existing.id))
      : []

    const desiredKey = levels
      .map(({ name, level }) => `${exerciseIds.get(name) ?? name}:${level}`)
      .sort()
      .join("|")
    const existingKey = existingEntries
      .map(({ exerciseId, level }) => `${exerciseId}:${level}`)
      .sort()
      .join("|")

    const unchanged =
      existing &&
      existing.name === track.name &&
      existing.movementPattern === track.movementPattern &&
      existing.isSystem &&
      existing.createdById === null &&
      desiredKey === existingKey

    if (unchanged) {
      tracksUnchanged += 1
      console.log(`  ok track: ${track.slug}`)
      continue
    }

    if (dryRun) {
      if (existing) tracksUpdated += 1
      else tracksCreated += 1
      console.log(`  dry-run ${existing ? "update" : "create"} track: ${track.slug}`)
      continue
    }

    const missing = levels.filter(({ name }) => !exerciseIds.has(name))
    if (missing.length > 0) {
      throw new Error(
        `Track "${track.slug}" is missing exercise ids for: ${missing.map((m) => m.name).join(", ")}`
      )
    }

    await db.transaction(async (tx) => {
      const now = new Date()
      let trackId: string

      if (existing) {
        await tx
          .update(ProgressionTrack)
          .set({
            name: track.name,
            movementPattern: track.movementPattern,
            isSystem: true,
            createdById: null,
            updatedAt: now,
          })
          .where(eq(ProgressionTrack.id, existing.id))
        trackId = existing.id
      } else {
        const [created] = await tx
          .insert(ProgressionTrack)
          .values({
            slug: track.slug,
            name: track.name,
            movementPattern: track.movementPattern,
            isSystem: true,
            createdById: null,
            updatedAt: now,
          })
          .returning({ id: ProgressionTrack.id })
        trackId = created.id
      }

      // Replace the ladder wholesale so reordering never trips the (trackId, level) unique constraint.
      await tx
        .delete(ProgressionTrackExercise)
        .where(eq(ProgressionTrackExercise.trackId, trackId))
      await tx.insert(ProgressionTrackExercise).values(
        levels.map(({ name, level }) => ({
          trackId,
          exerciseId: exerciseIds.get(name)!,
          level,
        }))
      )
    })

    if (existing) tracksUpdated += 1
    else tracksCreated += 1
    console.log(`  ${existing ? "updated" : "created"} track: ${track.slug}`)
  }

  return { tracksCreated, tracksUpdated, tracksUnchanged }
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`)
}

async function main() {
  const dryRun = hasFlag("dryRun")

  if (hasFlag("help") || hasFlag("h")) {
    console.log("Usage: pnpm seed:system-exercises [--dryRun]")
    console.log("")
    console.log(
      "Seeds CFSC Level-1 exercises as shared system library rows (isSystem=true)."
    )
    console.log(
      "Existing matches by name are promoted to system (createdById cleared)."
    )
    console.log(
      "Then upserts system progression tracks by slug and replaces their exercise levels."
    )
    process.exit(0)
  }

  validateTracks()

  let created = 0
  let promoted = 0
  let unchanged = 0
  const exerciseIds = new Map<string, string>()

  for (const raw of SYSTEM_EXERCISES) {
    const exercise = withTaxonomy(raw)
    const existingRows = await db
      .select()
      .from(Exercise)
      .where(ilike(Exercise.name, exercise.name))
      .limit(1)

    const existing = existingRows[0]

    if (existing) {
      exerciseIds.set(exercise.name, existing.id)
      const tagsEqual =
        JSON.stringify([...(existing.tags ?? [])].sort()) ===
        JSON.stringify([...(exercise.tags ?? [])].sort())
      const needsPromotion =
        !existing.isSystem ||
        existing.createdById !== null ||
        existing.description !== exercise.description ||
        existing.movementRole !== exercise.movementRole ||
        existing.movementPattern !== exercise.movementPattern ||
        existing.isBaseline !== exercise.isBaseline ||
        !tagsEqual

      if (!needsPromotion) {
        unchanged += 1
        console.log(`  ok: ${exercise.name}`)
        continue
      }

      if (dryRun) {
        promoted += 1
        console.log(`  dry-run promote: ${exercise.name}`)
        continue
      }

      await updateExercise(existing.id, {
        description: exercise.description,
        muscleGroup: exercise.muscleGroup,
        planeOfMotion: exercise.planeOfMotion,
        support: exercise.support,
        equipment: exercise.equipment,
        movementRole: exercise.movementRole,
        movementPattern: exercise.movementPattern,
        isBaseline: exercise.isBaseline,
        tags: exercise.tags,
        isSystem: true,
        createdById: null,
      })

      promoted += 1
      console.log(`  promoted: ${exercise.name}`)
      continue
    }

    if (dryRun) {
      created += 1
      console.log(`  dry-run create: ${exercise.name}`)
      continue
    }

    const [createdRow] = await createExercise({
      name: exercise.name,
      description: exercise.description,
      muscleGroup: exercise.muscleGroup,
      planeOfMotion: exercise.planeOfMotion,
      support: exercise.support,
      equipment: exercise.equipment,
      movementRole: exercise.movementRole,
      movementPattern: exercise.movementPattern,
      isBaseline: exercise.isBaseline,
      tags: exercise.tags,
      isSystem: true,
      createdById: null,
    })

    exerciseIds.set(exercise.name, createdRow.id)
    created += 1
    console.log(`  created: ${exercise.name}`)
  }

  console.log("")
  console.log("Progression tracks:")
  const tracks = await seedProgressionTracks(exerciseIds, dryRun)

  console.log("")
  console.log(
    dryRun
      ? `Dry run complete: ${created} would be created, ${promoted} would be promoted, ${unchanged} already system (${SYSTEM_EXERCISES.length} total).`
      : `Done: ${created} created, ${promoted} promoted, ${unchanged} unchanged (${SYSTEM_EXERCISES.length} total).`
  )
  console.log(
    dryRun
      ? `Tracks: ${tracks.tracksCreated} would be created, ${tracks.tracksUpdated} would be updated, ${tracks.tracksUnchanged} unchanged (${PROGRESSION_TRACKS.length} total).`
      : `Tracks: ${tracks.tracksCreated} created, ${tracks.tracksUpdated} updated, ${tracks.tracksUnchanged} unchanged (${PROGRESSION_TRACKS.length} total).`
  )
  console.log("System library exercises are visible to every coach.")

  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
