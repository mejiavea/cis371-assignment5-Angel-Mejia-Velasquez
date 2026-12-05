import { computed, ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase";
import tempretures from "../data/tempretures.json";

type Ingredient = {
  id: string;
  name: string;
  color: string;
};

type BeverageRecipe = {
  id: string;
  userId: string;
  name: string;
  temp: string;
  base: Ingredient;
  syrup: Ingredient;
  creamer: Ingredient;
};

function ingredientFromData(id: string, data: DocumentData): Ingredient {
  if (typeof data.name !== "string" || typeof data.color !== "string") {
    throw new Error(`Ingredient ${id} is missing a name or color.`);
  }
  return { id, name: data.name, color: data.color };
}

function beverageFromData(id: string, data: DocumentData): BeverageRecipe {
  const isIngredient = (value: unknown): value is Ingredient =>
    typeof value === "object" &&
    value !== null &&
    "id" in value && typeof value.id === "string" &&
    "name" in value && typeof value.name === "string" &&
    "color" in value && typeof value.color === "string";

  if (
    typeof data.userId !== "string" ||
    typeof data.name !== "string" ||
    typeof data.temp !== "string" ||
    !isIngredient(data.base) ||
    !isIngredient(data.creamer) ||
    !isIngredient(data.syrup)
  ) {
    throw new Error(`Beverage ${id} contains invalid data.`);
  }
  return {
    id,
    userId: data.userId,
    name: data.name,
    temp: data.temp,
    base: data.base,
    creamer: data.creamer,
    syrup: data.syrup,
  };
}

export const useBeverageStore = defineStore("BeverageStore", () => {
  const bases = ref<Ingredient[]>([]);
  const creamers = ref<Ingredient[]>([]);
  const syrups = ref<Ingredient[]>([]);
  const temps = tempretures;
  const currentTemp = ref(temps[0]);
  const selectedBaseId = ref("");
  const selectedCreamerId = ref("");
  const selectedSyrupId = ref("");
  const currentBase = computed(
    () => bases.value.find((item) => item.id === selectedBaseId.value) ?? null
  );
  const currentCreamer = computed(
    () => creamers.value.find((item) => item.id === selectedCreamerId.value) ?? null
  );
  const currentSyrup = computed(
    () => syrups.value.find((item) => item.id === selectedSyrupId.value) ?? null
  );
  const user = shallowRef<User | null>(null);
  const beverages = ref<BeverageRecipe[]>([]);
  const currentBeverage = ref<BeverageRecipe | null>(null);
  const error = ref("");
  let unsubscribe: Unsubscribe | undefined;
  let listenerVersion = 0;

  async function init() {
    const snapshots = await Promise.all(
      ["bases", "creamers", "syrups"].map((name) => getDocs(collection(db, name)))
    );
    const ingredients = snapshots.map((snapshot) =>
      snapshot.docs.map((item) => ingredientFromData(item.id, item.data()))
    );
    if (ingredients.some((items) => items.length === 0)) {
      throw new Error("One or more ingredient collections are empty.");
    }

    [bases.value, creamers.value, syrups.value] = ingredients;
    selectedBaseId.value = bases.value[0].id;
    selectedCreamerId.value = creamers.value[0].id;
    selectedSyrupId.value = syrups.value[0].id;
  }

  function setUser(nextUser: User | null) {
    listenerVersion += 1;
    const version = listenerVersion;
    unsubscribe?.();
    unsubscribe = undefined;
    user.value = nextUser;
    beverages.value = [];
    currentBeverage.value = null;
    error.value = "";

    if (!nextUser) return;

    const userBeverages = query(
      collection(db, "beverages"),
      where("userId", "==", nextUser.uid)
    );
    unsubscribe = onSnapshot(
      userBeverages,
      (snapshot) => {
        if (version !== listenerVersion) return;
        try {
          const updated = snapshot.docs.map((item) => beverageFromData(item.id, item.data()));
          const selectedId = currentBeverage.value?.id;
          beverages.value = updated;
          currentBeverage.value =
            updated.find((item) => item.id === selectedId) ?? updated[0] ?? null;
          error.value = "";
        } catch (cause) {
          beverages.value = [];
          currentBeverage.value = null;
          error.value = cause instanceof Error ? cause.message : "Could not read saved beverages.";
        }
      },
      (cause) => {
        if (version !== listenerVersion) return;
        beverages.value = [];
        currentBeverage.value = null;
        error.value = `Could not load saved beverages: ${cause.message}`;
      }
    );
  }

  async function makeBeverage(name: string): Promise<string> {
    if (!user.value) return "No user logged in, please sign in first.";

    const trimmedName = name.trim();
    if (
      !trimmedName || !temps.includes(currentTemp.value) ||
      !currentBase.value || !currentCreamer.value || !currentSyrup.value
    ) {
      return "Please complete all beverage options and the name before making a beverage.";
    }

    const beverageRef = doc(collection(db, "beverages"));
    const beverage: BeverageRecipe = {
      id: beverageRef.id,
      userId: user.value.uid,
      name: trimmedName,
      temp: currentTemp.value,
      base: { ...currentBase.value },
      creamer: { ...currentCreamer.value },
      syrup: { ...currentSyrup.value },
    };
    await setDoc(beverageRef, beverage);
    return `Beverage ${trimmedName} made successfully!`;
  }

  function showBeverage(id: string) {
    const beverage = beverages.value.find((item) => item.id === id);
    if (!beverage) throw new Error(`Saved beverage ${id} was not found.`);
    currentBeverage.value = beverage;
    currentTemp.value = beverage.temp;
    selectedBaseId.value = beverage.base.id;
    selectedCreamerId.value = beverage.creamer.id;
    selectedSyrupId.value = beverage.syrup.id;
  }

  return {
    bases, creamers, syrups, temps, currentTemp,
    selectedBaseId, selectedCreamerId, selectedSyrupId,
    currentBase, currentCreamer, currentSyrup,
    user, beverages, currentBeverage, error,
    init, setUser, makeBeverage, showBeverage,
  };
});
