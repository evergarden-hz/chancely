/** Runs before the first paint: the saved choice, else the system setting. */
export const THEME_SCRIPT = `try{var s=localStorage.getItem("theme");if(s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.scheme="dark"}catch(e){}`;
