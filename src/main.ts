import { createApp } from "vue";
import { createPinia } from "pinia";
import { onAuthStateChanged } from "firebase/auth";
import "./styles/mug.scss";
import App from "./App.vue";
import { auth } from "./firebase";
import { useBeverageStore } from "./stores/beverageStore";

const pinia = createPinia();
const beverageStore = useBeverageStore(pinia);

async function start() {
  try {
    await beverageStore.init();
    onAuthStateChanged(
      auth,
      (user) => beverageStore.setUser(user),
      (error) => {
        beverageStore.setUser(null);
        beverageStore.error = `Could not monitor sign-in state: ${error.message}`;
      }
    );
    createApp(App).use(pinia).mount("#app");
  } catch (error) {
    console.error("Could not initialize beverage ingredients:", error);
    const root = document.getElementById("app");
    if (root) root.textContent = "Could not load beverage ingredients. Please reload and try again.";
  }
}

void start();
