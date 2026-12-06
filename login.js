(() => {
  const form = document.querySelector("#loginForm");
  const message = document.querySelector("#formMessage");
  const password = document.querySelector("#loginPassword");
  const toggle = document.querySelector("#togglePassword");
  const interactiveMascots = [...document.querySelectorAll(".role-figure")];
  const typingText = document.querySelector(".typing-text");

  if (typingText && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const characters = Array.from(typingText.dataset.text || typingText.textContent || "");
    typingText.textContent = "";
    characters.forEach((character, index) => {
      const span = document.createElement("span");
      span.className = "typing-character";
      span.textContent = character;
      span.style.setProperty("--wave-index", index);
      typingText.append(span);
    });
    typingText.classList.add("typing-text--wave");
  }

  function setMascotAction(figure, action) {
    const image = figure.querySelector("img");
    const source = image?.dataset[action];
    if (source && image.src !== new URL(source, document.baseURI).href) {
      image.src = source;
    }
  }

  interactiveMascots.forEach((figure) => {
    const image = figure.querySelector("img");
    setMascotAction(figure, "idle");
    figure.addEventListener("pointerenter", () => setMascotAction(figure, "greet"));
    figure.addEventListener("pointerleave", () => setMascotAction(figure, "idle"));
    figure.addEventListener("focusin", () => setMascotAction(figure, "greet"));
    figure.addEventListener("focusout", () => setMascotAction(figure, "idle"));
    image?.setAttribute("draggable", "false");
  });

  function showMessage(text) {
    message.textContent = text;
    message.hidden = false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    showMessage("账号登录暂未开放。你可以先使用访客体验进入工作台。");
  });

  toggle.addEventListener("click", () => {
    const isVisible = password.type === "text";
    password.type = isVisible ? "password" : "text";
    toggle.textContent = isVisible ? "显示" : "隐藏";
    toggle.setAttribute("aria-label", isVisible ? "显示密码" : "隐藏密码");
    toggle.setAttribute("aria-pressed", String(!isVisible));
  });

  document.querySelector("#forgotPassword").addEventListener("click", () => {
    showMessage("账号找回功能暂未开放；当前可以直接进入访客体验。");
  });

  document.querySelector("#registerLink").addEventListener("click", () => {
    showMessage("账号注册功能暂未开放；当前可以直接进入访客体验。");
  });
})();
