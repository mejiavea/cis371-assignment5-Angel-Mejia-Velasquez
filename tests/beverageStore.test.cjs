const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const { createPinia } = require("pinia");

function createStore() {
  const collections = {
    bases: [{ id: "b1", name: "Black Tea", color: "#8B4513" }],
    creamers: [{ id: "c1", name: "No Cream", color: "transparent" }],
    syrups: [{ id: "s1", name: "No Syrup", color: "transparent" }],
  };
  const listeners = [];
  const writes = [];
  const firestore = {
    collection: (_db, name) => ({ name }),
    doc: (collection) => ({ collection, id: "generated-id" }),
    getDocs: async ({ name }) => ({
      docs: collections[name].map((item) => ({ id: item.id, data: () => item })),
    }),
    where: (field, operator, value) => ({ field, operator, value }),
    query: (collection, filter) => ({ collection, filter }),
    onSnapshot: (query, next, error) => {
      const listener = { query, next, error, stopped: false };
      listeners.push(listener);
      return () => { listener.stopped = true; };
    },
    setDoc: async (reference, data) => { writes.push({ reference, data }); },
  };
  const sourcePath = path.resolve(__dirname, "../src/stores/beverageStore.ts");
  const source = readFileSync(sourcePath, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const module = { exports: {} };
  const localRequire = (name) => {
    if (name === "firebase/firestore") return firestore;
    if (name === "../firebase") return { db: {} };
    if (name === "../data/tempretures.json") {
      return require(path.resolve(__dirname, "../src/data/tempretures.json"));
    }
    return require(name);
  };
  new Function("require", "module", "exports", compiled)(localRequire, module, module.exports);
  return {
    store: module.exports.useBeverageStore(createPinia()),
    collections,
    listeners,
    writes,
    firestore,
  };
}

function snapshot(items) {
  return { docs: items.map((item) => ({ id: item.id, data: () => item })) };
}

function beverage(id, userId, name = id) {
  return {
    id, userId, name, temp: "Cold",
    base: { id: "b1", name: "Black Tea", color: "#8B4513" },
    creamer: { id: "c1", name: "No Cream", color: "transparent" },
    syrup: { id: "s1", name: "No Syrup", color: "transparent" },
  };
}

test("init loads all ingredient collections and establishes defaults", async () => {
  const { store, collections } = createStore();
  await store.init();
  assert.deepEqual(store.bases, collections.bases);
  assert.deepEqual(store.creamers, collections.creamers);
  assert.deepEqual(store.syrups, collections.syrups);
  assert.equal(store.currentBase.id, "b1");
  assert.equal(store.currentCreamer.id, "c1");
  assert.equal(store.currentSyrup.id, "s1");

  collections.syrups.length = 0;
  await assert.rejects(store.init(), /ingredient collections are empty/);
});

test("listeners follow the current user and ignore stale updates", async () => {
  const { store, listeners, collections } = createStore();
  collections.bases.push({ id: "b2", name: "Green Tea", color: "#C8E6C9" });
  collections.creamers.push({ id: "c2", name: "Milk", color: "AliceBlue" });
  collections.syrups.push({ id: "s2", name: "Vanilla", color: "#FFEFD5" });
  await store.init();
  store.setUser({ uid: "alice" });
  assert.deepEqual(listeners[0].query.filter, { field: "userId", operator: "==", value: "alice" });
  const selected = {
    ...beverage("two", "alice"),
    base: collections.bases[1],
    creamer: collections.creamers[1],
    syrup: collections.syrups[1],
  };
  listeners[0].next(snapshot([beverage("one", "alice"), selected]));
  assert.equal(store.currentBeverage.id, "one");
  store.showBeverage("two");
  assert.equal(store.currentBeverage.id, "two");
  assert.equal(store.currentTemp, "Cold");
  assert.equal(store.currentBase.id, "b2");
  assert.equal(store.currentCreamer.id, "c2");
  assert.equal(store.currentSyrup.id, "s2");
  listeners[0].next(snapshot([beverage("two", "alice", "Updated")]));
  assert.equal(store.currentBeverage.name, "Updated");
  listeners[0].next(snapshot([]));
  assert.deepEqual(store.beverages, []);
  assert.equal(store.currentBeverage, null);

  store.setUser({ uid: "bob" });
  assert.equal(listeners[0].stopped, true);
  assert.deepEqual(store.beverages, []);
  assert.equal(store.currentBeverage, null);
  listeners[0].next(snapshot([beverage("old", "alice")]));
  assert.deepEqual(store.beverages, []);
  listeners[1].next(snapshot([beverage("new", "bob")]));
  assert.equal(store.currentBeverage.id, "new");
  store.setUser(null);
  assert.equal(listeners[1].stopped, true);
  assert.equal(store.user, null);
  assert.deepEqual(store.beverages, []);
  assert.equal(store.currentBeverage, null);
});

test("creation validates inputs, writes ownership, and propagates failures", async () => {
  const { store, listeners, writes, firestore } = createStore();
  await store.init();
  assert.equal(await store.makeBeverage("Tea"), "No user logged in, please sign in first.");
  store.setUser({ uid: "alice" });
  assert.match(await store.makeBeverage("  "), /Please complete all beverage options/);
  store.selectedBaseId = "missing";
  assert.match(await store.makeBeverage("Tea"), /Please complete all beverage options/);
  store.selectedBaseId = "b1";
  assert.equal(await store.makeBeverage(" Tea "), "Beverage Tea made successfully!");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].reference.id, "generated-id");
  assert.equal(writes[0].data.id, "generated-id");
  assert.equal(writes[0].data.userId, "alice");
  assert.equal(writes[0].data.name, "Tea");
  listeners[0].next(snapshot([writes[0].data]));
  assert.equal(store.beverages[0].name, "Tea");

  firestore.setDoc = async () => { throw new Error("permission denied"); };
  await assert.rejects(store.makeBeverage("Tea"), /permission denied/);
  listeners[0].error(new Error("listener failed"));
  assert.match(store.error, /listener failed/);
  assert.deepEqual(store.beverages, []);
});
