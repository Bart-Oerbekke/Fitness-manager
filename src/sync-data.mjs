import {emptyState, parseBackup} from "./storage.mjs";

// A workout in progress only leaves the device as a finished history entry.
const fields = {
  custom: "id name muscle equipment",
  workouts: "id name archived samplePages workoutPages exercises",
  programs: "id name start weeks archived archivedFrom entries overrides",
  events: "id type name date time minutes series week programId workoutId overrides",
  history: "id type name date minutes rpe note eventId workoutId started finished restUntil workoutPages exercises",
  recovery: "date sleep energy soreness",
  exercise: "id exerciseId name equipment muscle sets reps kg ea bodyweight rest warmupCount warmupReps warmupKg mode instructions supersetNext pairId setTargets workoutGroup skipped logs",
  entry: "workoutId days",
  target: "reps kg rir rpe drop",
  log: "reps kg done warmup extra target"
};
const collections = ["custom","workouts","programs","events","history","recovery"];
const preferences = ["favorites","recent"];
const invalid = () => { throw Error("Onbekend trainingsveld. Controleer je back-up."); };
function checkKeys(row, type, nested = []) {
  const keys = fields[type].split(" ");
  for (const [key,value] of Object.entries(row)) {
    if (!keys.includes(key) || (value && typeof value === "object" && !nested.includes(key))) invalid();
  }
}
function checkExercises(row, type) {
  checkKeys(row, type, ["workoutPages","exercises"]);
  if (row.workoutPages && (!Array.isArray(row.workoutPages) || !row.workoutPages.every(x => typeof x === "string"))) invalid();
  if (type === "history" && row.type !== "fitness" && row.exercises != null) invalid();
  for (const exercise of row.exercises || []) {
    checkKeys(exercise, "exercise", ["logs","setTargets"]);
    if (type === "workouts" && exercise.logs != null) invalid();
    for (const target of exercise.setTargets || []) checkKeys(target, "target");
    for (const log of exercise.logs || []) {
      checkKeys(log, "log", ["target"]);
      if (log.target) checkKeys(log.target, "target");
    }
  }
}
export function validateTraining(input) {
  if (!input || input.active != null || Object.keys(input).some(k => k!=="changes" && !Object.hasOwn(emptyState(),k))) invalid();
  if ([...collections,...preferences].some(key=>!Array.isArray(input[key]))) invalid();
  const data = parseBackup(JSON.stringify(input));
  if(!data.changes?.length)delete data.changes;
  const linked=data.history.map(s=>s.eventId).filter(Boolean);
  if(new Set(linked).size!==linked.length)invalid();
  for (const key of ["custom","recovery"]) for (const row of data[key]) checkKeys(row,key);
  for (const key of ["workouts","history"]) for (const row of data[key]) checkExercises(row,key);
  for (const e of data.events) checkKeys(e,"events",["overrides"]);
  for (const p of data.programs) {
    checkKeys(p,"programs",["entries","overrides"]);
    for (const entry of p.entries) checkKeys(entry,"entry",["days"]);
  }
  return data;
}
export function trainingOnly(state) {
  const data = emptyState();
  for (const key of [...collections,...preferences]) data[key] = state[key];
  if(state.changes?.length)data.changes=state.changes;
  return validateTraining(data);
}

export const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
function keyed(rows) {
  return new Map((rows??[]).map(row => [row.id ?? row.date,row]));
}

// Three-way merge at record granularity. Absence after a shared base means deletion.
export function reconcile(base,local,remote,choice) {
  const merged = emptyState(), conflicts = [];
  function choose(key,original,left,right) {
    if (equal(left,right) || equal(right,original)) return left;
    if (equal(left,original)) return right;
    conflicts.push({key,local:left,remote:right});
    const side=Array.isArray(choice)?choice[conflicts.length-1]:choice;
    return side === "server" ? right : left;
  }
  for (const key of [...collections,"changes"]) {
    if(key==="changes"&&!local.changes&&!remote.changes)continue;
    merged[key]=[];
    const before = keyed(base[key]), left = keyed(local[key]), right = keyed(remote[key]);
    for (const id of new Set([...right.keys(),...left.keys()])) {
      const row = choose(key,before.get(id),left.get(id),right.get(id));
      if (row) merged[key].push(row);
    }
  }
  for (const key of preferences) merged[key] = choose(key,base[key],local[key],remote[key]);
  // Revalidate the combined graph, including double completion on different devices.
  try {
    // Independently regenerated schedules can have entirely new event IDs.
    // Selecting just the program record would leave a mixture of both timetables.
    for(const row of conflicts.filter(c=>c.key==="programs")){
      const id=(row.local??row.remote).id;
      const schedule=s=>s.events.filter(e=>e.programId===id);
      if(!equal(schedule(local),schedule(remote)))throw Error("Verschillende programmaplanningen");
    }
    return {payload:validateTraining(merged), conflicts};
  } catch {
    // A concurrent delete can also break program/workout links. Never post a partial graph.
    return {payload:(Array.isArray(choice)?choice[0]:choice) === "server" ? remote : local, conflicts:[{key:"all",local,remote}]};
  }
}
