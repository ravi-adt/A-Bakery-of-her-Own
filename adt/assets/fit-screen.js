(() => {
  const FIT_CLASS = "adt-fit-screen";
  const STYLE_ID = "adt-fit-screen-style";
  const BOTTOM_SPACE_VAR = "--adt-fit-bottom-space";
  let frameId = 0;
  let initialized = false;
  let resizeObserver = null;

  const getViewportHeight = () =>
    window.visualViewport?.height ||
    window.innerHeight ||
    document.documentElement.clientHeight ||
    0;

  const getViewportWidth = () =>
    window.visualViewport?.width ||
    window.innerWidth ||
    document.documentElement.clientWidth ||
    0;

  const isVisible = (element) => {
    if (!element || !document.body.contains(element)) {
      return false;
    }

    const style = window.getComputedStyle(element);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.opacity === "0"
    ) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  const ensureStyle = () => {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
html.${FIT_CLASS},
html.${FIT_CLASS} body {
  min-height: 100dvh;
  height: 100%;
  overflow: hidden;
}

html.${FIT_CLASS} body {
  align-items: stretch !important;
  justify-content: flex-start !important;
}

html.${FIT_CLASS} main {
  width: 100%;
  min-height: calc(100dvh - var(${BOTTOM_SPACE_VAR}, 0px));
}

html.${FIT_CLASS} #content {
  box-sizing: border-box;
  min-height: 0 !important;
  height: calc(100dvh - var(${BOTTOM_SPACE_VAR}, 0px));
  overflow: hidden;
  padding-left: clamp(0.75rem, 3vw, 1.5rem) !important;
  padding-right: clamp(0.75rem, 3vw, 1.5rem) !important;
  padding-top: clamp(0.75rem, 2vh, 3rem) !important;
  padding-bottom: clamp(0.75rem, 2vh, 3rem) !important;
}

html.${FIT_CLASS} #content > section {
  flex: 0 0 auto;
  transform-origin: center center;
  will-change: transform;
}
`;

    document.head.appendChild(style);
  };

  const getBottomSafeSpace = () => {
    const viewportHeight = getViewportHeight();
    const viewportWidth = getViewportWidth();
    const candidates = [
      document.querySelector("#interface-container .fixed.bottom-0.left-0.right-0") ||
        document.querySelector(".fixed.bottom-0.left-0.right-0"),
      document.getElementById("sign-language-bottom-container"),
    ];

    return candidates.reduce((maxSpace, element) => {
      if (!isVisible(element)) {
        return maxSpace;
      }

      const rect = element.getBoundingClientRect();
      const isFullWidth =
        rect.width >= viewportWidth * 0.55 ||
        element.id === "sign-language-bottom-container";

      if (!isFullWidth) {
        return maxSpace;
      }

      return Math.max(maxSpace, Math.max(0, viewportHeight - rect.top) + 8);
    }, 0);
  };

  const fitPage = () => {
    ensureStyle();

    const content = document.getElementById("content");
    if (!content) {
      return;
    }

    const section =
      Array.from(content.children).find((child) => child.tagName === "SECTION") ||
      content.firstElementChild;

    if (!section) {
      return;
    }

    document.documentElement.classList.add(FIT_CLASS);
    document.documentElement.style.setProperty(
      BOTTOM_SPACE_VAR,
      `${getBottomSafeSpace()}px`
    );

    section.style.transform = "none";
    section.style.transformOrigin = "center center";

    const contentRect = content.getBoundingClientRect();
    const availableWidth = Math.max(content.clientWidth, Math.floor(contentRect.width));
    const availableHeight = Math.max(
      content.clientHeight,
      Math.floor(contentRect.height)
    );

    const sectionRect = section.getBoundingClientRect();
    const naturalWidth = Math.ceil(Math.max(section.scrollWidth, sectionRect.width));
    const naturalHeight = Math.ceil(Math.max(section.scrollHeight, sectionRect.height));

    let scale = 1;
    if (
      availableWidth > 0 &&
      availableHeight > 0 &&
      naturalWidth > 0 &&
      naturalHeight > 0
    ) {
      scale = Math.min(1, availableWidth / naturalWidth, availableHeight / naturalHeight);
    }

    if (!Number.isFinite(scale) || scale <= 0) {
      scale = 1;
    }

    section.style.transform = `scale(${scale})`;
    content.dataset.fitScale = scale.toFixed(3);
  };

  const scheduleFit = () => {
    if (frameId) {
      cancelAnimationFrame(frameId);
    }

    frameId = requestAnimationFrame(() => {
      fitPage();
      window.setTimeout(fitPage, 60);
    });
  };

  const initialize = () => {
    if (initialized) {
      return;
    }

    initialized = true;
    ensureStyle();

    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(() => {
        scheduleFit();
      });

      resizeObserver.observe(document.documentElement);
      if (document.body) {
        resizeObserver.observe(document.body);
      }
    }

    const passive = { passive: true };
    window.addEventListener("resize", scheduleFit, passive);
    window.visualViewport?.addEventListener("resize", scheduleFit, passive);
    window.addEventListener("load", scheduleFit, passive);
    window.addEventListener("orientationchange", scheduleFit, passive);
    window.addEventListener("zoomchange", scheduleFit);
    document.addEventListener("adt-language-changed", scheduleFit);
    document.addEventListener("transitionend", scheduleFit, true);
    document.addEventListener("animationend", scheduleFit, true);
    document.fonts?.ready?.then(scheduleFit).catch(() => {});

    [0, 100, 300, 700].forEach((delay) => {
      window.setTimeout(scheduleFit, delay);
    });
  };

  const boot = () => {
    initialize();
    scheduleFit();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
