<template>
  <main class="app">
    <div class="auth-actions">
      <template v-if="beverageStore.user">
        <span>
          Signed in as {{ beverageStore.user.displayName || beverageStore.user.email || "user" }}
        </span>
        <button type="button" :disabled="isAuthBusy" @click="signOutUser">
          Sign out
        </button>
      </template>
      <button v-else type="button" :disabled="isAuthBusy" @click="withGoogle">
        Sign in with Google
      </button>
    </div>

    <Beverage
      :is-iced="beverageStore.currentTemp === 'Cold'"
      :base-color="selectedBaseColor"
      :creamer-color="selectedCreamerColor"
      :syrup-color="selectedSyrupColor"
      :has-creamer="hasCreamer"
      :has-syrup="hasSyrup"
    />

    <ul class="selections">
      <li>
        <template v-for="temp in beverageStore.temps" :key="temp">
          <label>
            <input
              :id="`r${temp}`"
              v-model="beverageStore.currentTemp"
              type="radio"
              name="temperature"
              :value="temp"
            />
            {{ temp }}
          </label>
        </template>
      </li>
      <li>
        <template v-for="base in beverageStore.bases" :key="base.id">
          <label>
            <input
              :id="`r${base.id}`"
              v-model="beverageStore.selectedBaseId"
              type="radio"
              name="base"
              :value="base.id"
            />
            {{ base.name }}
          </label>
        </template>
      </li>
      <li>
        <template v-for="syrup in beverageStore.syrups" :key="syrup.id">
          <label>
            <input
              :id="`r${syrup.id}`"
              v-model="beverageStore.selectedSyrupId"
              type="radio"
              name="syrup"
              :value="syrup.id"
            />
            {{ syrup.name }}
          </label>
        </template>
      </li>
      <li>
        <template v-for="creamer in beverageStore.creamers" :key="creamer.id">
          <label>
            <input
              :id="`r${creamer.id}`"
              v-model="beverageStore.selectedCreamerId"
              type="radio"
              name="creamer"
              :value="creamer.id"
            />
            {{ creamer.name }}
          </label>
        </template>
      </li>
    </ul>

    <div class="recipe-actions">
      <label for="beverage-name">Name</label>
      <input
        id="beverage-name"
        v-model="beverageName"
        type="text"
        placeholder="Beverage Name"
        @keyup.enter="makeBeverage"
      />
      <button
        type="button"
        :disabled="!beverageStore.user || isSaving || isAuthBusy"
        @click="makeBeverage"
      >
        🍺 Make Beverage
      </button>
    </div>

    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="beverageStore.error" role="alert">{{ beverageStore.error }}</p>

    <div v-if="beverageStore.user" id="beverage-container" class="saved-beverages">
      <button
        v-for="beverage in beverageStore.beverages"
        :key="beverage.id"
        type="button"
        @click="beverageStore.showBeverage(beverage.id)"
      >
        {{ beverage.name }}
      </button>
    </div>
  </main>
</template>

<script setup lang="ts">
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { computed, ref, watch } from "vue";
import Beverage from "./components/Beverage.vue";
import { auth } from "./firebase";
import { useBeverageStore } from "./stores/beverageStore";

const beverageStore = useBeverageStore();
const beverageName = ref("");
const message = ref("");
const isSaving = ref(false);
const isAuthBusy = ref(false);
let userVersion = 0;

watch(
  () => beverageStore.user?.uid,
  () => {
    userVersion += 1;
    beverageName.value = "";
    message.value = beverageStore.user ? "Signed in successfully." : "";
    isSaving.value = false;
  },
  { flush: "sync" }
);

const selectedBaseColor = computed(
  () =>
    beverageStore.bases.find((base) => base.id === beverageStore.selectedBaseId)?.color ??
    "transparent"
);
const selectedCreamer = computed(() =>
  beverageStore.creamers.find(
    (creamer) => creamer.id === beverageStore.selectedCreamerId
  )
);
const selectedCreamerColor = computed(
  () => selectedCreamer.value?.color ?? "transparent"
);
const hasCreamer = computed(
  () => selectedCreamer.value !== undefined && selectedCreamer.value.name !== "No Cream"
);
const selectedSyrup = computed(() =>
  beverageStore.syrups.find((syrup) => syrup.id === beverageStore.selectedSyrupId)
);
const selectedSyrupColor = computed(
  () => selectedSyrup.value?.color ?? "transparent"
);
const hasSyrup = computed(
  () => selectedSyrup.value !== undefined && selectedSyrup.value.name !== "No Syrup"
);

async function withGoogle() {
  if (isAuthBusy.value) return;
  isAuthBusy.value = true;
  message.value = "";
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    message.value = error instanceof Error
      ? `Could not sign in: ${error.message}`
      : "Could not sign in.";
  } finally {
    isAuthBusy.value = false;
  }
}

async function signOutUser() {
  if (isAuthBusy.value) return;
  isAuthBusy.value = true;
  message.value = "";
  try {
    await signOut(auth);
  } catch (error) {
    message.value = error instanceof Error
      ? `Could not sign out: ${error.message}`
      : "Could not sign out.";
  } finally {
    isAuthBusy.value = false;
  }
}

async function makeBeverage() {
  if (!beverageStore.user || isSaving.value || isAuthBusy.value) return;
  const name = beverageName.value.trim();
  const version = userVersion;
  isSaving.value = true;
  try {
    const result = await beverageStore.makeBeverage(name);
    if (version !== userVersion) return;
    message.value = result;
    if (result === `Beverage ${name} made successfully!`) {
      beverageName.value = "";
    }
  } catch (error) {
    if (version !== userVersion) return;
    message.value = error instanceof Error
      ? `Could not save beverage: ${error.message}`
      : "Could not save beverage.";
  } finally {
    if (version === userVersion) isSaving.value = false;
  }
}
</script>

<style lang="scss">
body,
html {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  background-color: #6e4228;
  background: linear-gradient(to bottom, #6e4228 0%, #956f5a 100%);
}

.app {
  text-align: center;
}

.auth-actions {
  position: relative;
  z-index: 1;
  margin-bottom: 5rem;
}

.selections {
  list-style: none;
  padding: 0;
}

.selections li,
.recipe-actions,
.saved-beverages {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
  margin: 0.75rem 0;
}

.selections label,
.recipe-actions {
  align-items: center;
}
</style>
