/**
 * This file will automatically be loaded by vite and run in the "renderer" context.
 * To learn more about the differences between the "main" and the "renderer" context in
 * Electron, visit:
 *
 * https://electronjs.org/docs/tutorial/process-model
 *
 * By default, Node.js integration in this file is disabled. When enabling Node.js integration
 * in a renderer process, please be aware of potential security implications. You can read
 * more about security risks here:
 *
 * https://electronjs.org/docs/tutorial/security
 *
 * To enable Node.js integration in this file, open up `main.js` and enable the `nodeIntegration`
 * flag:
 *
 * ```
 *  // Create the browser window.
 *  mainWindow = new BrowserWindow({
 *    width: 800,
 *    height: 600,
 *    webPreferences: {
 *      nodeIntegration: true
 *    }
 *  });
 * ```
 */

import "./index.css";
import ui from "@nuxt/ui/vue-plugin";

import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import App from "./App.vue";
import Dashboard from "./pages/Dashboard.vue";
import Events from "./pages/Events.vue";
import Athletes from "./pages/Athletes.vue";
import Teams from "./pages/Teams.vue";
import Run from "./pages/Run.vue";
import Results from "./pages/Results.vue";
import Settings from "./pages/Settings.vue";
import Adjust from "./pages/Adjust.vue";

const app = createApp(App);
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "dashboard", component: Dashboard },
    { path: "/events", name: "events", component: Events },
    { path: "/athletes", name: "athletes", component: Athletes },
    { path: "/teams", name: "teams", component: Teams },
    { path: "/run", name: "run", component: Run },
    { path: "/results", name: "results", component: Results },
    { path: "/settings", name: "settings", component: Settings },
    { path: "/adjust", name: "adjust", component: Adjust },
  ],
});

app.use(router);
app.use(ui);
app.mount("#app");
