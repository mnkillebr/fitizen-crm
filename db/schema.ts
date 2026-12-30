import { boolean, index, integer, jsonb, pgEnum, pgTable, real, text, timestamp, unique, uuid, varchar } from "drizzle-orm/pg-core";
import { relations } from 'drizzle-orm';

export const Role = pgEnum('Role', ['coach', 'member'])

export const Sex = pgEnum('Sex', [
  'male',
  'female',
  'other',
  'prefer_not_to_say',
])

export const SignInAttemptOutcome = pgEnum('SignInAttemptOutcome', [
  'no_invite',
  'invalid_invite',
  'email_mismatch',
  'invite_expired',
  'invite_used',
])

export const WorkoutStyle = pgEnum('WorkoutStyle', [
  'strength_circuit',
  'hiit',
  'cardio',
  'corrective_protocol',
])

export const WorkoutStatus = pgEnum('WorkoutStatus', [
  'scheduled',
  'in_progress',
  'completed',
  'no_show',
])

export const WorkoutLogStatus = pgEnum('WorkoutLogStatus', [
  'in_progress',
  'completed',
  'cancelled',
  'no_show',
])

/** Groups exercises within a workout; maps to circuits, HIIT intervals, cardio segments, or straight sets. */
export const WorkoutBlockType = pgEnum('WorkoutBlockType', [
  'circuit',
  'interval',
  'segment',
  'straight_set',
])

export const ExercisePrescriptionMode = pgEnum('ExercisePrescriptionMode', [
  'reps',
  'time',
  'distance',
])

export const ExercisePlaneOfMotion = pgEnum('ExercisePlaneOfMotion', [
  'sagittal',
  'frontal',
  'transverse',
])

export const ExerciseSupport = pgEnum('ExerciseSupport', [
  'unilateral',
  'bilateral',
  'dynamic',
])

export const ExerciseMuscleGroup = pgEnum('ExerciseMuscleGroup', [
  'chest',
  'back',
  'shoulders',
  'arms',
  'legs',
  'core',
])

export const ExerciseEquipment = pgEnum('ExerciseEquipment', [
  'machine',
  'barbell',
  'dumbbell',
  'kettlebell',
  'resistance_band',
  'cable',
  'bodyweight',
  'trx',
  'rings',
  'foam_roller',
  'stability_ball',
  'medicine_ball',
  'sandbag',
  'sled',
  'rower',
  'ski_erg',
  'parallettes',
  'trap_bar',
  'glider',
  'plyo_box',
  'landmine',
  'dowel',
  'plate',
])

export const ExerciseSwapReason = pgEnum('ExerciseSwapReason', [
  'client_needs_regression',
  'equipment_unavailable',
  'client_needs_progression',
])

/** Session-phase role for program generation (prep / power / strength / cardio). */
export const ExerciseMovementRole = pgEnum('ExerciseMovementRole', [
  'prep',
  'power',
  'strength',
  'cardio',
])

/** Movement pattern taxonomy used for day themes and candidate pools. */
export const ExerciseMovementPattern = pgEnum('ExerciseMovementPattern', [
  'knee_dominant',
  'hip_dominant',
  'horizontal_press',
  'vertical_press',
  'horizontal_pull',
  'vertical_pull',
  'anti_extension',
  'anti_rotation',
  'anti_flexion',
  'anti_lateral_flexion',
  'carry',
  'motor_control',
  'ladder',
  'plyometric',
  'mobility',
  'arms',
  'cardio',
  'other',
])

export const TrainingProgramStatus = pgEnum('TrainingProgramStatus', [
  'draft',
  'active',
  'archived',
])

export const TrainingProgramGenerationMode = pgEnum('TrainingProgramGenerationMode', [
  'fresh',
  'continue',
])

export const TrainingExperienceBand = pgEnum('TrainingExperienceBand', [
  'beginner',
  'returning',
  'intermediate',
  'advanced',
])

/** Biological sex used by Mifflin–St Jeor (male/female only). */
export const NutritionSex = pgEnum('NutritionSex', ['male', 'female'])

export const NutritionActivityLevel = pgEnum('NutritionActivityLevel', [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
  'extra_active',
])

export const NutritionGoal = pgEnum('NutritionGoal', [
  'maintain',
  'mild_loss',
  'moderate_loss',
  'mild_gain',
  'moderate_gain',
])

export const SessionLocation = pgEnum('SessionLocation', [
  'in_person',
  'phone',
  'video_call',
])

export type ExercisePlaneOfMotionValue =
  (typeof ExercisePlaneOfMotion.enumValues)[number]
export type ExerciseSupportValue = (typeof ExerciseSupport.enumValues)[number]
export type ExerciseMuscleGroupValue = (typeof ExerciseMuscleGroup.enumValues)[number]
export type ExerciseEquipmentValue = (typeof ExerciseEquipment.enumValues)[number]
export type ExerciseSwapReasonValue = (typeof ExerciseSwapReason.enumValues)[number]
export type ExerciseMovementRoleValue =
  (typeof ExerciseMovementRole.enumValues)[number]
export type ExerciseMovementPatternValue =
  (typeof ExerciseMovementPattern.enumValues)[number]
export type TrainingProgramStatusValue =
  (typeof TrainingProgramStatus.enumValues)[number]
export type TrainingProgramGenerationModeValue =
  (typeof TrainingProgramGenerationMode.enumValues)[number]
export type TrainingExperienceBandValue =
  (typeof TrainingExperienceBand.enumValues)[number]

export const User = pgTable('User', {
	id: uuid('id').primaryKey().defaultRandom(),
	firstName: text('firstName').notNull(),
	lastName: text('lastName').notNull(),
  age: integer(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  /** Cloudinary delivery URL for the user's profile photo. */
  avatarUrl: text('avatarUrl'),
  /** IANA timezone used for calendar availability and local time conversion. */
  timeZone: text('timeZone'),
	createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
	updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
	role: Role('role').notNull(),
  approvedCoach: boolean('approved').notNull().default(false),
  admin: boolean('admin').notNull().default(false),
});

export const GoogleProfile = pgTable('GoogleProfile', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId').references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  profileId: varchar('profileId').notNull().unique(), 
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: text('name').notNull(),
  picture: text('picture').notNull(),
  verifiedEmail: boolean('verifiedEmail').notNull().default(false),
});

export const Invite = pgTable('Invite', {
  id: uuid('id').primaryKey().defaultRandom(),
  token: varchar('token', { length: 64 }).notNull().unique(),
  role: Role('role').notNull(),
  email: varchar('email', { length: 255 }),
  createdById: uuid('createdById')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  coachId: uuid('coachId')
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  expiresAt: timestamp('expiresAt', { precision: 3 }).notNull(),
  usedAt: timestamp('usedAt', { precision: 3 }),
  usedByUserId: uuid('usedByUserId')
    .references(() => User.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
});

export const SignInAttempt = pgTable('SignInAttempt', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull(),
  googleProfileId: varchar('googleProfileId', { length: 255 }).notNull(),
  attemptedRole: Role('attemptedRole').notNull(),
  inviteToken: varchar('inviteToken', { length: 64 }),
  outcome: SignInAttemptOutcome('outcome').notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
});

/** Reusable exercise catalog (e.g. barbell bench press) for prescriptions and trend queries. */
export const Exercise = pgTable('Exercise', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  description: text('description'),
  /** Optional demo or instructional video URL (e.g. YouTube, Vimeo). */
  videoUrl: text('videoUrl'),
  /** Sagittal, frontal, or transverse plane of movement. */
  planeOfMotion: ExercisePlaneOfMotion('planeOfMotion').notNull(),
  /** Unilateral, bilateral or dynamic support/stabilization pattern. */
  support: ExerciseSupport('support').notNull(),
  /** Primary muscle group(s) targeted by the exercise. */
  muscleGroup: ExerciseMuscleGroup('muscleGroup').notNull(),
  /** Primary equipment used to perform the movement. */
  equipment: ExerciseEquipment('equipment').notNull(),
  /** Session-phase role for program generation. */
  movementRole: ExerciseMovementRole('movementRole').notNull().default('strength'),
  /** Movement pattern used for day themes and candidate pools. */
  movementPattern: ExerciseMovementPattern('movementPattern')
    .notNull()
    .default('other'),
  /** Entry-level / baseline progression marker from CFSC sheet. */
  isBaseline: boolean('isBaseline').notNull().default(false),
  /** Soft labels for sport/emphasis matching (e.g. golf, rotational). */
  tags: text('tags').array().notNull().default([]),
  /**
   * Shared library exercises visible to every coach.
   * Coach-created rows keep `isSystem = false` and are scoped by `createdById`.
   */
  isSystem: boolean('isSystem').notNull().default(false),
  /** Authoring coach for private catalog rows; null for system library exercises. */
  createdById: uuid('createdById')
    .references(() => User.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/**
 * A difficulty ladder of related exercises within a movement pattern
 * (e.g. push up variations vs dumbbell bench variations in `horizontal_press`).
 */
export const ProgressionTrack = pgTable('ProgressionTrack', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Stable identifier used by the seed script to upsert system tracks. */
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  movementPattern: ExerciseMovementPattern('movementPattern').notNull(),
  /** Minimum client experience band eligible for auto-selection in program generation. */
  minExperienceBand: TrainingExperienceBand('minExperienceBand').notNull().default('beginner'),
  description: text('description'),
  /** Shared library tracks visible to every coach; coach tracks are scoped by `createdById`. */
  isSystem: boolean('isSystem').notNull().default(false),
  createdById: uuid('createdById')
    .references(() => User.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/**
 * Places an exercise on a progression track. An exercise may sit on many tracks.
 * `level` 0 = baseline; negative = regression, positive = progression (steps of 10).
 */
export const ProgressionTrackExercise = pgTable(
  'ProgressionTrackExercise',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    trackId: uuid('trackId')
      .notNull()
      .references(() => ProgressionTrack.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    exerciseId: uuid('exerciseId')
      .notNull()
      .references(() => Exercise.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    level: integer('level').notNull(),
  },
  (t) => [
    unique().on(t.trackId, t.exerciseId),
    unique().on(t.trackId, t.level),
    index('ProgressionTrackExercise_exerciseId_idx').on(t.exerciseId),
  ]
)

/**
 * A member's current rung on a progression track.
 * Missing rows mean level 0 (baseline).
 */
export const MemberTrackLevel = pgTable(
  'MemberTrackLevel',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: uuid('memberId')
      .notNull()
      .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    trackId: uuid('trackId')
      .notNull()
      .references(() => ProgressionTrack.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    currentLevel: integer('currentLevel').notNull().default(0),
    updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
  },
  (t) => [
    unique().on(t.memberId, t.trackId),
    index('MemberTrackLevel_memberId_idx').on(t.memberId),
  ]
)

/**
 * Prescribed workout assigned to a member by a coach.
 * Structure is defined by ordered blocks whose shape depends on `style`.
 */
export const Workout = pgTable('Workout', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  memberId: uuid('memberId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  /** Set when a member creates an ad-hoc workout; null for coach-assigned. */
  createdById: uuid('createdById').references(() => User.id, {
    onDelete: 'set null',
    onUpdate: 'cascade',
  }),
  workoutDate: timestamp('workoutDate', { precision: 3 }).notNull(),
  style: WorkoutStyle('style').notNull(),
  status: WorkoutStatus('status').notNull().default('scheduled'),
  title: text('title'),
  notes: text('notes'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Weekly vs biweekly exercise lock for generated programs. */
export const ProgramRecurrenceCadence = pgEnum('ProgramRecurrenceCadence', [
  'weekly',
  'biweekly',
])

export type ProgramRecurrenceCadenceValue =
  (typeof ProgramRecurrenceCadence.enumValues)[number]

/** Reusable training questionnaire defaults for a member. */
export const MemberTrainingPrefs = pgTable('MemberTrainingPrefs', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('memberId')
    .notNull()
    .unique()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  frequency: integer('frequency').notNull().default(3),
  sessionMinutes: integer('sessionMinutes').notNull().default(60),
  splitKey: text('splitKey').notNull().default('push_pull_legs'),
  sport: text('sport'),
  /** How often matching week/day slots reuse the same exercise IDs. */
  recurrenceCadence: ProgramRecurrenceCadence('recurrenceCadence')
    .notNull()
    .default('biweekly'),
  weeklyCardioMinutes: integer('weeklyCardioMinutes').notNull().default(60),
  experienceBand: TrainingExperienceBand('experienceBand')
    .notNull()
    .default('intermediate'),
  /** Preferred training weekdays as 0=Sun..6=Sat (JS getDay). */
  preferredWeekdays: integer('preferredWeekdays').array().notNull().default([]),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/**
 * A 4-week mesocycle block generated (or continued) for a client.
 * Rolling weeks 5+ are new rows chained via `priorProgramId`.
 */
export const TrainingProgram = pgTable('TrainingProgram', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  memberId: uuid('memberId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  startDate: timestamp('startDate', { precision: 3 }).notNull(),
  weeks: integer('weeks').notNull().default(4),
  status: TrainingProgramStatus('status').notNull().default('draft'),
  generationMode: TrainingProgramGenerationMode('generationMode')
    .notNull()
    .default('fresh'),
  priorProgramId: uuid('priorProgramId'),
  /** Snapshot of questionnaire answers at generation time. */
  questionnaire: jsonb('questionnaire').notNull().default({}),
  /** Draft workout payloads before commit (JSON). Cleared or ignored after active. */
  draftPayload: jsonb('draftPayload'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Links a committed program to its scheduled Workout rows. */
export const TrainingProgramWorkout = pgTable('TrainingProgramWorkout', {
  id: uuid('id').primaryKey().defaultRandom(),
  programId: uuid('programId')
    .notNull()
    .references(() => TrainingProgram.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
  workoutId: uuid('workoutId')
    .notNull()
    .references(() => Workout.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  weekIndex: integer('weekIndex').notNull(),
  dayIndex: integer('dayIndex').notNull(),
})

/**
 * A grouping unit inside a workout.
 * - `circuit`: exercises performed in succession, repeated for `rounds` with rest between rounds.
 * - `interval`: HIIT work/rest timing applied to block exercises.
 * - `segment`: cardio duration/intensity target; may have zero block exercises when the segment itself is the activity.
 */
export const WorkoutBlock = pgTable('WorkoutBlock', {
  id: uuid('id').primaryKey().defaultRandom(),
  workoutId: uuid('workoutId')
    .notNull()
    .references(() => Workout.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  blockType: WorkoutBlockType('blockType').notNull(),
  orderIndex: integer('orderIndex').notNull(),
  name: text('name'),
  rounds: integer('rounds'),
  restBetweenRoundsSeconds: integer('restBetweenRoundsSeconds'),
  workDurationSeconds: integer('workDurationSeconds'),
  restDurationSeconds: integer('restDurationSeconds'),
  targetDurationSeconds: integer('targetDurationSeconds'),
  targetIntensity: text('targetIntensity'),
  notes: text('notes'),
})

/** Prescribed exercise within a workout block. */
export const WorkoutBlockExercise = pgTable('WorkoutBlockExercise', {
  id: uuid('id').primaryKey().defaultRandom(),
  blockId: uuid('blockId')
    .notNull()
    .references(() => WorkoutBlock.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  exerciseId: uuid('exerciseId')
    .notNull()
    .references(() => Exercise.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  orderIndex: integer('orderIndex').notNull(),
  prescriptionMode: ExercisePrescriptionMode('prescriptionMode').notNull(),
  targetReps: integer('targetReps'),
  targetDistance: integer('targetDistance'),
  targetDurationSeconds: integer('targetDurationSeconds'),
  targetRpe: integer('targetRpe'),
  targetWeight: real('targetWeight'),
  tempo: varchar('tempo', { length: 32 }),
  cues: text('cues'),
  accessories: text('accessories'),
  restAfterSeconds: integer('restAfterSeconds'),
})

/**
 * Reusable workout template in a coach's library.
 * Assigning copies the template into a Workout instance for a client.
 */
export const WorkoutTemplate = pgTable('WorkoutTemplate', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  style: WorkoutStyle('style').notNull(),
  title: text('title').notNull(),
  notes: text('notes'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** A grouping unit inside a workout template. */
export const WorkoutTemplateBlock = pgTable('WorkoutTemplateBlock', {
  id: uuid('id').primaryKey().defaultRandom(),
  templateId: uuid('templateId')
    .notNull()
    .references(() => WorkoutTemplate.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  blockType: WorkoutBlockType('blockType').notNull(),
  orderIndex: integer('orderIndex').notNull(),
  name: text('name'),
  rounds: integer('rounds'),
  restBetweenRoundsSeconds: integer('restBetweenRoundsSeconds'),
  workDurationSeconds: integer('workDurationSeconds'),
  restDurationSeconds: integer('restDurationSeconds'),
  targetDurationSeconds: integer('targetDurationSeconds'),
  targetIntensity: text('targetIntensity'),
  notes: text('notes'),
})

/** Prescribed exercise within a workout template block. */
export const WorkoutTemplateBlockExercise = pgTable('WorkoutTemplateBlockExercise', {
  id: uuid('id').primaryKey().defaultRandom(),
  blockId: uuid('blockId')
    .notNull()
    .references(() => WorkoutTemplateBlock.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  exerciseId: uuid('exerciseId')
    .notNull()
    .references(() => Exercise.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  orderIndex: integer('orderIndex').notNull(),
  prescriptionMode: ExercisePrescriptionMode('prescriptionMode').notNull(),
  targetReps: integer('targetReps'),
  targetDistance: integer('targetDistance'),
  targetDurationSeconds: integer('targetDurationSeconds'),
  targetRpe: integer('targetRpe'),
  targetWeight: real('targetWeight'),
  tempo: varchar('tempo', { length: 32 }),
  cues: text('cues'),
  accessories: text('accessories'),
  restAfterSeconds: integer('restAfterSeconds'),
})

/** Workout session log with actual performance data in `WorkoutLogEntry` rows. */
export const WorkoutLog = pgTable('WorkoutLog', {
  id: uuid('id').primaryKey().defaultRandom(),
  workoutId: uuid('workoutId')
    .references(() => Workout.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  memberId: uuid('memberId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  loggedById: uuid('loggedById')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  status: WorkoutLogStatus('status').notNull(),
  startedAt: timestamp('startedAt', { precision: 3 }).notNull().defaultNow(),
  completedAt: timestamp('completedAt', { precision: 3 }),
  notes: text('notes'),
  memberFeedback: text('memberFeedback'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Actual reps, time, distance, RPE, and load logged for a prescribed (or ad-hoc) exercise. */
export const WorkoutLogEntry = pgTable('WorkoutLogEntry', {
  id: uuid('id').primaryKey().defaultRandom(),
  workoutLogId: uuid('workoutLogId')
    .notNull()
    .references(() => WorkoutLog.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  blockExerciseId: uuid('blockExerciseId')
    .references(() => WorkoutBlockExercise.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  exerciseId: uuid('exerciseId')
    .notNull()
    .references(() => Exercise.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  originalExerciseId: uuid('originalExerciseId').references(() => Exercise.id, {
    onDelete: 'set null',
    onUpdate: 'cascade',
  }),
  swapReason: ExerciseSwapReason('swapReason'),
  roundNumber: integer('roundNumber').notNull().default(1),
  setNumber: integer('setNumber'),
  /** Groups rounds of a session one-off (null for planned block exercises). */
  adjunctId: uuid('adjunctId'),
  /** Session override; null falls back to the planned block exercise. */
  prescriptionMode: ExercisePrescriptionMode('prescriptionMode'),
  tempo: varchar('tempo', { length: 32 }),
  cues: text('cues'),
  accessories: text('accessories'),
  actualReps: integer('actualReps'),
  actualDistance: integer('actualDistance'),
  actualDurationSeconds: integer('actualDurationSeconds'),
  actualRpe: integer('actualRpe'),
  actualWeight: real('actualWeight'),
  notes: text('notes'),
})

/** Links coaches to the members on their roster (one coach → many members). */
export const CoachMember = pgTable('CoachMember', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  memberId: uuid('memberId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
});

/** Baseline body metrics collected during member onboarding (1:1 with member User). */
export const MemberProfile = pgTable('MemberProfile', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId')
    .notNull()
    .unique()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  sex: Sex('sex').notNull(),
  /** Total height in inches (UI collects feet + inches; 0.1 precision). */
  heightInches: real('heightInches').notNull(),
  weightLbs: real('weightLbs').notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Free-text S.M.A.R.T. fitness goals for a member (1–3 enforced in app validation). */
export const FitnessGoal = pgTable('FitnessGoal', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  statement: text('statement').notNull(),
  orderIndex: integer('orderIndex').notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/**
 * Latest TDEE + macro targets for a member (1:1 with member User).
 * Inputs are snapshotted so the saved plan stays explainable if profile metrics change.
 */
export const MemberNutritionTarget = pgTable('MemberNutritionTarget', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId')
    .notNull()
    .unique()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  age: integer('age').notNull(),
  sex: NutritionSex('sex').notNull(),
  heightInches: real('heightInches').notNull(),
  weightLbs: real('weightLbs').notNull(),
  activityLevel: NutritionActivityLevel('activityLevel').notNull(),
  goal: NutritionGoal('goal').notNull(),
  bmr: real('bmr').notNull(),
  tdee: real('tdee').notNull(),
  targetCalories: real('targetCalories').notNull(),
  proteinPercent: integer('proteinPercent').notNull(),
  carbsPercent: integer('carbsPercent').notNull(),
  fatPercent: integer('fatPercent').notNull(),
  proteinGrams: integer('proteinGrams').notNull(),
  carbsGrams: integer('carbsGrams').notNull(),
  fatGrams: integer('fatGrams').notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/**
 * InBody composition scan for a member.
 * Weight and skeletal muscle mass are stored in lbs; BMR in kcal.
 */
export const InBodyScan = pgTable('InBodyScan', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('memberId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  recordedById: uuid('recordedById')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  scannedAt: timestamp('scannedAt', { precision: 3 }).notNull(),
  weightLbs: real('weightLbs').notNull(),
  skeletalMuscleMassLbs: real('skeletalMuscleMassLbs').notNull(),
  percentBodyFat: real('percentBodyFat').notNull(),
  ecwRatio: real('ecwRatio').notNull(),
  basalMetabolicRate: real('basalMetabolicRate').notNull(),
  notes: text('notes'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Reusable calendar session templates owned by a coach. */
export const SessionType = pgTable('SessionType', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  name: text('name').notNull(),
  durationMinutes: integer('durationMinutes').notNull(),
  location: SessionLocation('location').notNull(),
  address: text('address'),
  meetingUrl: text('meetingUrl'),
  description: text('description'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Booked coach/client calendar session (optionally linked to a workout). */
export const CalendarSession = pgTable('CalendarSession', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  memberId: uuid('memberId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  sessionTypeId: uuid('sessionTypeId').references(() => SessionType.id, {
    onDelete: 'set null',
    onUpdate: 'cascade',
  }),
  workoutId: uuid('workoutId').references(() => Workout.id, {
    onDelete: 'set null',
    onUpdate: 'cascade',
  }),
  title: text('title').notNull(),
  description: text('description'),
  durationMinutes: integer('durationMinutes').notNull(),
  location: SessionLocation('location').notNull(),
  address: text('address'),
  meetingUrl: text('meetingUrl'),
  startsAt: timestamp('startsAt', { precision: 3, withTimezone: true }).notNull(),
  endsAt: timestamp('endsAt', { precision: 3, withTimezone: true }).notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Named weekly availability schedule for a coach. */
export const AvailabilitySchedule = pgTable('AvailabilitySchedule', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  name: text('name').notNull(),
  timeZone: text('timeZone').notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

/** Per-weekday availability toggle within a schedule. */
export const AvailabilityDay = pgTable('AvailabilityDay', {
  id: uuid('id').primaryKey().defaultRandom(),
  scheduleId: uuid('scheduleId')
    .notNull()
    .references(() => AvailabilitySchedule.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
  /** 0 = Sunday … 6 = Saturday */
  dayOfWeek: integer('dayOfWeek').notNull(),
  isAvailable: boolean('isAvailable').notNull().default(false),
})

/** Local time-of-day ranges for an available weekday. */
export const AvailabilitySlot = pgTable('AvailabilitySlot', {
  id: uuid('id').primaryKey().defaultRandom(),
  dayId: uuid('dayId')
    .notNull()
    .references(() => AvailabilityDay.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
  /** Minutes from local midnight in the schedule timezone. */
  startMinute: integer('startMinute').notNull(),
  endMinute: integer('endMinute').notNull(),
})

/** Coach blocked time that cannot be booked. */
export const BlockedTime = pgTable('BlockedTime', {
  id: uuid('id').primaryKey().defaultRandom(),
  coachId: uuid('coachId')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  title: text('title'),
  allDay: boolean('allDay').notNull().default(false),
  startsAt: timestamp('startsAt', { precision: 3, withTimezone: true }).notNull(),
  endsAt: timestamp('endsAt', { precision: 3, withTimezone: true }).notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 }).notNull(),
})

export const UserRelations = relations(User, ({ one, many }) => ({
  googleProfile: one(GoogleProfile, {
    fields: [User.id],
    references: [GoogleProfile.userId],
  }),
  memberProfile: one(MemberProfile, {
    fields: [User.id],
    references: [MemberProfile.userId],
  }),
  nutritionTarget: one(MemberNutritionTarget, {
    fields: [User.id],
    references: [MemberNutritionTarget.userId],
  }),
  fitnessGoals: many(FitnessGoal),
  coachedMembers: many(CoachMember, { relationName: 'coachMembers' }),
  coachAssignment: one(CoachMember, {
    fields: [User.id],
    references: [CoachMember.memberId],
    relationName: 'memberCoach',
  }),
  invitesCreated: many(Invite, { relationName: 'invitesCreated' }),
  exercisesCreated: many(Exercise, { relationName: 'exercisesCreated' }),
  progressionTracksCreated: many(ProgressionTrack, {
    relationName: 'progressionTracksCreated',
  }),
  coachedWorkouts: many(Workout, { relationName: 'workoutCoach' }),
  assignedWorkouts: many(Workout, { relationName: 'workoutMember' }),
  workoutTemplates: many(WorkoutTemplate, { relationName: 'workoutTemplateCoach' }),
  coachedWorkoutLogs: many(WorkoutLog, { relationName: 'workoutLogCoach' }),
  memberWorkoutLogs: many(WorkoutLog, { relationName: 'workoutLogMember' }),
  workoutLogsLogged: many(WorkoutLog, { relationName: 'workoutLogLoggedBy' }),
  inBodyScans: many(InBodyScan, { relationName: 'inBodyScanMember' }),
  inBodyScansRecorded: many(InBodyScan, { relationName: 'inBodyScanRecordedBy' }),
  sessionTypes: many(SessionType, { relationName: 'sessionTypeCoach' }),
  coachedCalendarSessions: many(CalendarSession, { relationName: 'calendarSessionCoach' }),
  memberCalendarSessions: many(CalendarSession, { relationName: 'calendarSessionMember' }),
  availabilitySchedules: many(AvailabilitySchedule, {
    relationName: 'availabilityScheduleCoach',
  }),
  blockedTimes: many(BlockedTime, { relationName: 'blockedTimeCoach' }),
  trainingPrefs: one(MemberTrainingPrefs, {
    fields: [User.id],
    references: [MemberTrainingPrefs.memberId],
  }),
  trackLevels: many(MemberTrackLevel),
  coachedTrainingPrograms: many(TrainingProgram, {
    relationName: 'trainingProgramCoach',
  }),
  memberTrainingPrograms: many(TrainingProgram, {
    relationName: 'trainingProgramMember',
  }),
}));

export const MemberTrainingPrefsRelations = relations(
  MemberTrainingPrefs,
  ({ one }) => ({
    member: one(User, {
      fields: [MemberTrainingPrefs.memberId],
      references: [User.id],
    }),
  })
)

export const TrainingProgramRelations = relations(
  TrainingProgram,
  ({ one, many }) => ({
    coach: one(User, {
      fields: [TrainingProgram.coachId],
      references: [User.id],
      relationName: 'trainingProgramCoach',
    }),
    member: one(User, {
      fields: [TrainingProgram.memberId],
      references: [User.id],
      relationName: 'trainingProgramMember',
    }),
    priorProgram: one(TrainingProgram, {
      fields: [TrainingProgram.priorProgramId],
      references: [TrainingProgram.id],
      relationName: 'trainingProgramPrior',
    }),
    programWorkouts: many(TrainingProgramWorkout),
  })
)

export const TrainingProgramWorkoutRelations = relations(
  TrainingProgramWorkout,
  ({ one }) => ({
    program: one(TrainingProgram, {
      fields: [TrainingProgramWorkout.programId],
      references: [TrainingProgram.id],
    }),
    workout: one(Workout, {
      fields: [TrainingProgramWorkout.workoutId],
      references: [Workout.id],
    }),
  })
)

export const MemberProfileRelations = relations(MemberProfile, ({ one }) => ({
  user: one(User, {
    fields: [MemberProfile.userId],
    references: [User.id],
  }),
}));

export const MemberNutritionTargetRelations = relations(
  MemberNutritionTarget,
  ({ one }) => ({
    user: one(User, {
      fields: [MemberNutritionTarget.userId],
      references: [User.id],
    }),
  })
)

export const FitnessGoalRelations = relations(FitnessGoal, ({ one }) => ({
  user: one(User, {
    fields: [FitnessGoal.userId],
    references: [User.id],
  }),
}));

export const InviteRelations = relations(Invite, ({ one }) => ({
  createdBy: one(User, {
    fields: [Invite.createdById],
    references: [User.id],
    relationName: 'invitesCreated',
  }),
  coach: one(User, {
    fields: [Invite.coachId],
    references: [User.id],
    relationName: 'inviteCoach',
  }),
  usedBy: one(User, {
    fields: [Invite.usedByUserId],
    references: [User.id],
    relationName: 'inviteUsedBy',
  }),
}));

export const GoogleProfileRelations = relations(GoogleProfile, ({ one }) => ({
  user: one(User, {
    fields: [GoogleProfile.userId],
    references: [User.id],
  }),
}));

export const CoachMemberRelations = relations(CoachMember, ({ one }) => ({
  coach: one(User, {
    fields: [CoachMember.coachId],
    references: [User.id],
    relationName: 'coachMembers',
  }),
  member: one(User, {
    fields: [CoachMember.memberId],
    references: [User.id],
    relationName: 'memberCoach',
  }),
}));

export const InBodyScanRelations = relations(InBodyScan, ({ one }) => ({
  member: one(User, {
    fields: [InBodyScan.memberId],
    references: [User.id],
    relationName: 'inBodyScanMember',
  }),
  recordedBy: one(User, {
    fields: [InBodyScan.recordedById],
    references: [User.id],
    relationName: 'inBodyScanRecordedBy',
  }),
}));

export const ExerciseRelations = relations(Exercise, ({ one, many }) => ({
  createdBy: one(User, {
    fields: [Exercise.createdById],
    references: [User.id],
    relationName: 'exercisesCreated',
  }),
  blockPrescriptions: many(WorkoutBlockExercise),
  templateBlockPrescriptions: many(WorkoutTemplateBlockExercise),
  logEntries: many(WorkoutLogEntry),
  progressionEntries: many(ProgressionTrackExercise),
}));

export const ProgressionTrackRelations = relations(ProgressionTrack, ({ one, many }) => ({
  createdBy: one(User, {
    fields: [ProgressionTrack.createdById],
    references: [User.id],
    relationName: 'progressionTracksCreated',
  }),
  entries: many(ProgressionTrackExercise),
  memberLevels: many(MemberTrackLevel),
}));

export const ProgressionTrackExerciseRelations = relations(
  ProgressionTrackExercise,
  ({ one }) => ({
    track: one(ProgressionTrack, {
      fields: [ProgressionTrackExercise.trackId],
      references: [ProgressionTrack.id],
    }),
    exercise: one(Exercise, {
      fields: [ProgressionTrackExercise.exerciseId],
      references: [Exercise.id],
    }),
  })
);

export const MemberTrackLevelRelations = relations(
  MemberTrackLevel,
  ({ one }) => ({
    member: one(User, {
      fields: [MemberTrackLevel.memberId],
      references: [User.id],
    }),
    track: one(ProgressionTrack, {
      fields: [MemberTrackLevel.trackId],
      references: [ProgressionTrack.id],
    }),
  })
);

export const WorkoutRelations = relations(Workout, ({ one, many }) => ({
  coach: one(User, {
    fields: [Workout.coachId],
    references: [User.id],
    relationName: 'workoutCoach',
  }),
  member: one(User, {
    fields: [Workout.memberId],
    references: [User.id],
    relationName: 'workoutMember',
  }),
  createdBy: one(User, {
    fields: [Workout.createdById],
    references: [User.id],
    relationName: 'workoutCreatedBy',
  }),
  blocks: many(WorkoutBlock),
  logs: many(WorkoutLog),
  calendarSessions: many(CalendarSession),
  programLinks: many(TrainingProgramWorkout),
}));

export const SessionTypeRelations = relations(SessionType, ({ one, many }) => ({
  coach: one(User, {
    fields: [SessionType.coachId],
    references: [User.id],
    relationName: 'sessionTypeCoach',
  }),
  sessions: many(CalendarSession),
}))

export const CalendarSessionRelations = relations(CalendarSession, ({ one }) => ({
  coach: one(User, {
    fields: [CalendarSession.coachId],
    references: [User.id],
    relationName: 'calendarSessionCoach',
  }),
  member: one(User, {
    fields: [CalendarSession.memberId],
    references: [User.id],
    relationName: 'calendarSessionMember',
  }),
  sessionType: one(SessionType, {
    fields: [CalendarSession.sessionTypeId],
    references: [SessionType.id],
  }),
  workout: one(Workout, {
    fields: [CalendarSession.workoutId],
    references: [Workout.id],
  }),
}))

export const AvailabilityScheduleRelations = relations(
  AvailabilitySchedule,
  ({ one, many }) => ({
    coach: one(User, {
      fields: [AvailabilitySchedule.coachId],
      references: [User.id],
      relationName: 'availabilityScheduleCoach',
    }),
    days: many(AvailabilityDay),
  })
)

export const AvailabilityDayRelations = relations(
  AvailabilityDay,
  ({ one, many }) => ({
    schedule: one(AvailabilitySchedule, {
      fields: [AvailabilityDay.scheduleId],
      references: [AvailabilitySchedule.id],
    }),
    slots: many(AvailabilitySlot),
  })
)

export const AvailabilitySlotRelations = relations(AvailabilitySlot, ({ one }) => ({
  day: one(AvailabilityDay, {
    fields: [AvailabilitySlot.dayId],
    references: [AvailabilityDay.id],
  }),
}))

export const BlockedTimeRelations = relations(BlockedTime, ({ one }) => ({
  coach: one(User, {
    fields: [BlockedTime.coachId],
    references: [User.id],
    relationName: 'blockedTimeCoach',
  }),
}))

export const WorkoutBlockRelations = relations(WorkoutBlock, ({ one, many }) => ({
  workout: one(Workout, {
    fields: [WorkoutBlock.workoutId],
    references: [Workout.id],
  }),
  exercises: many(WorkoutBlockExercise),
}));

export const WorkoutBlockExerciseRelations = relations(WorkoutBlockExercise, ({ one, many }) => ({
  block: one(WorkoutBlock, {
    fields: [WorkoutBlockExercise.blockId],
    references: [WorkoutBlock.id],
  }),
  exercise: one(Exercise, {
    fields: [WorkoutBlockExercise.exerciseId],
    references: [Exercise.id],
  }),
  logEntries: many(WorkoutLogEntry),
}));

export const WorkoutLogRelations = relations(WorkoutLog, ({ one, many }) => ({
  workout: one(Workout, {
    fields: [WorkoutLog.workoutId],
    references: [Workout.id],
  }),
  coach: one(User, {
    fields: [WorkoutLog.coachId],
    references: [User.id],
    relationName: 'workoutLogCoach',
  }),
  member: one(User, {
    fields: [WorkoutLog.memberId],
    references: [User.id],
    relationName: 'workoutLogMember',
  }),
  loggedBy: one(User, {
    fields: [WorkoutLog.loggedById],
    references: [User.id],
    relationName: 'workoutLogLoggedBy',
  }),
  entries: many(WorkoutLogEntry),
}));

export const WorkoutLogEntryRelations = relations(WorkoutLogEntry, ({ one }) => ({
  workoutLog: one(WorkoutLog, {
    fields: [WorkoutLogEntry.workoutLogId],
    references: [WorkoutLog.id],
  }),
  blockExercise: one(WorkoutBlockExercise, {
    fields: [WorkoutLogEntry.blockExerciseId],
    references: [WorkoutBlockExercise.id],
  }),
  exercise: one(Exercise, {
    fields: [WorkoutLogEntry.exerciseId],
    references: [Exercise.id],
  }),
  originalExercise: one(Exercise, {
    fields: [WorkoutLogEntry.originalExerciseId],
    references: [Exercise.id],
    relationName: 'workoutLogEntryOriginalExercise',
  }),
}));

export const WorkoutTemplateRelations = relations(WorkoutTemplate, ({ one, many }) => ({
  coach: one(User, {
    fields: [WorkoutTemplate.coachId],
    references: [User.id],
    relationName: 'workoutTemplateCoach',
  }),
  blocks: many(WorkoutTemplateBlock),
}));

export const WorkoutTemplateBlockRelations = relations(
  WorkoutTemplateBlock,
  ({ one, many }) => ({
    template: one(WorkoutTemplate, {
      fields: [WorkoutTemplateBlock.templateId],
      references: [WorkoutTemplate.id],
    }),
    exercises: many(WorkoutTemplateBlockExercise),
  })
);

export const WorkoutTemplateBlockExerciseRelations = relations(
  WorkoutTemplateBlockExercise,
  ({ one }) => ({
    block: one(WorkoutTemplateBlock, {
      fields: [WorkoutTemplateBlockExercise.blockId],
      references: [WorkoutTemplateBlock.id],
    }),
    exercise: one(Exercise, {
      fields: [WorkoutTemplateBlockExercise.exerciseId],
      references: [Exercise.id],
    }),
  })
);
