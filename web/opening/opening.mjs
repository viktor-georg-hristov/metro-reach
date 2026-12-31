const NAME = "Metrodex";
const LENGTH = 3200; // milliseconds before the map appears

// Skip it for people who turn motion off, and on every visit after the first in this tab.
export function shouldPlay(motionOff, seen) {
  return !motionOff && !seen;
}

// Each letter starts a little after the one before it.
export function letterDelay(index) {
  return 0.3 + index * 0.1;
}

function seenBefore() {
  try {
    const seen = sessionStorage.getItem("opening") === "seen";
    sessionStorage.setItem("opening", "seen");
    return seen;
  } catch {
    return false; // storage is switched off in this browser
  }
}

// Shows the opening screen over the page and removes it by itself. A click or any key skips it.
// The map keeps loading underneath, so nobody waits longer than they have to.
export function playOpening(folder = "opening") {
  const motionOff = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!shouldPlay(motionOff, seenBefore())) return;

  const screen = document.createElement("div");
  screen.id = "opening";
  const name = document.createElement("p");
  name.setAttribute("aria-label", NAME);
  name.setAttribute("role", "img");
  [...NAME].forEach((letter, index) => {
    const box = document.createElement("span");
    const glyph = document.createElement("b");
    glyph.textContent = letter;
    glyph.style.animationDelay = `${letterDelay(index)}s`;
    box.append(glyph);
    name.append(box);
  });
  screen.append(name);
  document.body.append(screen);

  // The streets are a bonus: if they fail to load, the name still plays.
  fetch(`${folder}/streets.svg`)
    .then((response) => (response.ok ? response.text() : ""))
    .then((svg) => screen.insertAdjacentHTML("afterbegin", svg))
    .catch(() => {});

  const leave = () => {
    clearTimeout(timer);
    removeEventListener("keydown", leave);
    screen.classList.add("leaving");
    setTimeout(() => screen.remove(), 500);
  };
  const timer = setTimeout(leave, LENGTH);
  screen.addEventListener("click", leave);
  addEventListener("keydown", leave);
}
