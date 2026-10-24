// El tema elegido se guarda en el navegador: "light", "dark" o nada (sigue al sistema).
export const THEME_KEY = "platon:tema";

/**
 * Corre en el <head>, antes de pintar la página: pone la clase "dark" según lo elegido o lo que
 * pida el sistema. Si no puede leer el almacenamiento (modo privado), sigue al sistema.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});}catch(e){}var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";})();`;
