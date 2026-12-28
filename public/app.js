"use strict";

(() => {
  document.documentElement.classList.add("js");

  const state = {
    categories: [],
    courses: [],
    allCourses: [],
    demoClasses: [],
    mediaLibrary: null,
    mediaLibraryError: false,
    localUploads: [],
    mediaObjectUrls: [],
    contentStorageError: null,
    mediaCategory: { pdfs: "All", videos: "All", audio: "All" },
    mediaQuery: { pdfs: "", videos: "", audio: "" },
    voiceNotes: [],
    voiceActiveId: null,
    voiceLoadFailed: false,
    voiceRecordedBlob: null,
    voiceRecordedFileName: "",
    voiceRecordPreviewUrl: null,
    voiceRecorder: null,
    voiceRecordChunks: [],
    voiceRecordTimer: null,
    voiceRecordStartedAt: 0,
    videoPlaylist: [],
    videoActiveId: null,
    videoLoadFailed: false,
    adminUsers: [],
    requireCourseConsent: false,
    adminAccessLoadFailed: false,
    adminResetTarget: null,
    language: "hi",
    theme: "light",
    activeCategory: "All",
    query: "",
    user: null,
    doubts: [],
    doubtFilter: "all",
    doubtQuery: "",
    doubtImageUrl: null,
    doubtLoadFailed: false,
    myCourses: [],
    paymentConfig: { paymentsEnabled: false, razorpayKeyId: null },
    authMode: "login",
    pendingCourseId: null,
    activeCourse: null,
    lessons: [],
    activeLessonId: null,
    learningWasVisibleBeforePlayer: false,
    tourIndex: 0,
    tourTimer: null
  };

  const translations = window.PCSTUDIO_TRANSLATIONS;
  const config = window.PCSTUDIO_CONFIG;
  const courseFilters = [
    { value: "All", translationKey: "category.all" },
    { value: "AI & Tech Skills", translationKey: "courses.filterAiTech", courseIds: ["javascript", "data-basics", "python"] },
    { value: "Web Development", translationKey: "courses.filterWeb", courseIds: ["web-design", "javascript"] },
    { value: "Exam Prep", translationKey: "courses.filterExam", category: "Government Exams" },
    { value: "Free Resources", translationKey: "courses.filterFree", freeOnly: true }
  ];

  function t(key, values = {}) {
    const template = translations[state.language]?.ui?.[key] || translations.en.ui[key];
    if (typeof template !== "string") throw new Error(`Missing UI translation: ${key}`);
    return template.replace(/\{(\w+)\}/g, (match, name) => (
      Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match
    ));
  }

  function getCourseCopy(course) {
    return translations[state.language].courses[course.id] || { title: course.title, subtitle: course.subtitle };
  }

  function getLessonTitle(lesson) {
    return translations[state.language].lessons[lesson.id] || lesson.title;
  }

  function getCategoryLabel(category) {
    return translations[state.language].categories[category] || category;
  }

  function getLevelLabel(level) {
    return translations[state.language].levels[level] || level;
  }

  function getDemoCopy(demo) {
    return translations[state.language].demos[demo.id] || demo;
  }

  function formatDuration(duration) {
    return duration.replace(/\bmin\b/i, state.language === "hi" ? "मिनट" : "min");
  }

  function getTourSteps() {
    return translations[state.language].tour;
  }

  const elements = {
    courseGrid: document.getElementById("course-grid"),
    categoryList: document.getElementById("category-list"),
    courseSearch: document.getElementById("course-search"),
    headerSearchResults: document.getElementById("header-search-results"),
    emptyCourses: document.getElementById("empty-courses"),
    emptyCoursesMessage: document.getElementById("empty-courses-message"),
    emptyCoursesFreeLink: document.getElementById("empty-courses-free-link"),
    demoGrid: document.getElementById("demo-grid"),
    pdfGrid: document.getElementById("pdf-grid"),
    pdfGate: document.getElementById("pdf-auth-gate"),
    pdfSignInButton: document.getElementById("pdf-sign-in"),
    pdfWorkspace: document.getElementById("pdf-workspace"),
    courseConsentBanner: document.getElementById("course-consent-banner"),
    adminAccessPanel: document.getElementById("admin-access-panel"),
    adminRequireConsent: document.getElementById("admin-require-consent"),
    adminAccessStatus: document.getElementById("admin-access-status"),
    adminUserList: document.getElementById("admin-user-list"),
    adminResetDialog: document.getElementById("admin-reset-dialog"),
    adminResetForm: document.getElementById("admin-reset-form"),
    adminResetUserLabel: document.getElementById("admin-reset-user-label"),
    adminResetPassword: document.getElementById("admin-reset-password"),
    adminResetError: document.getElementById("admin-reset-error"),
    adminResetSubmit: document.getElementById("admin-reset-submit"),
    changePasswordOpen: document.getElementById("change-password-open"),
    changePasswordDialog: document.getElementById("change-password-dialog"),
    changePasswordForm: document.getElementById("change-password-form"),
    changeCurrentPassword: document.getElementById("change-current-password"),
    changeNewPassword: document.getElementById("change-new-password"),
    changePasswordError: document.getElementById("change-password-error"),
    changePasswordSubmit: document.getElementById("change-password-submit"),
    pdfFilters: document.getElementById("pdf-filters"),
    videoFilters: document.getElementById("video-filters"),
    audioFilters: document.getElementById("audio-filters"),
    pdfSearch: document.getElementById("pdf-search"),
    videoSearch: document.getElementById("video-search"),
    audioSearch: document.getElementById("audio-search"),
    pdfEmpty: document.getElementById("pdf-empty"),
    videoEmpty: document.getElementById("video-empty"),
    audioEmpty: document.getElementById("audio-empty"),
    videoGate: document.getElementById("video-auth-gate"),
    videoSignInButton: document.getElementById("video-sign-in"),
    videoWorkspace: document.getElementById("video-workspace"),
    videoLayout: document.querySelector(".video-layout"),
    videoRoleNote: document.getElementById("video-role-note"),
    videoTrackTotal: document.getElementById("video-track-total"),
    videoNowBadge: document.getElementById("video-now-badge"),
    videoNowIndex: document.getElementById("video-now-index"),
    videoNowCategory: document.getElementById("video-now-category"),
    videoNowTitle: document.getElementById("video-now-title"),
    videoNowDescription: document.getElementById("video-now-description"),
    videoNowDate: document.getElementById("video-now-date"),
    videoNowDuration: document.getElementById("video-now-duration"),
    videoPlaylistPlayer: document.getElementById("video-playlist-player"),
    videoPrevButton: document.getElementById("video-prev-button"),
    videoPlayToggle: document.getElementById("video-play-toggle"),
    videoNextButton: document.getElementById("video-next-button"),
    videoAutoplay: document.getElementById("video-autoplay"),
    videoLoadStatus: document.getElementById("video-load-status"),
    videoPlaylistList: document.getElementById("video-playlist-list"),
    videoUploadPanel: document.getElementById("video-upload-panel"),
    videoPlaylistUploadForm: document.getElementById("video-playlist-upload-form"),
    videoPlaylistTitle: document.getElementById("video-playlist-title"),
    videoPlaylistCategory: document.getElementById("video-playlist-category"),
    videoPlaylistDate: document.getElementById("video-playlist-date"),
    videoPlaylistDescription: document.getElementById("video-playlist-description"),
    videoPlaylistFile: document.getElementById("video-playlist-file"),
    videoPlaylistFileHint: document.getElementById("video-playlist-file-hint"),
    videoPlaylistUploadError: document.getElementById("video-playlist-upload-error"),
    videoPlaylistUploadSubmit: document.getElementById("video-playlist-upload-submit"),
    voiceGate: document.getElementById("voice-auth-gate"),
    voiceSignInButton: document.getElementById("voice-sign-in"),
    voiceWorkspace: document.getElementById("voice-workspace"),
    voiceLayout: document.querySelector(".voice-layout"),
    voiceRoleNote: document.getElementById("voice-role-note"),
    voiceTrackTotal: document.getElementById("voice-track-total"),
    voiceNowBadge: document.getElementById("voice-now-badge"),
    voiceNowIndex: document.getElementById("voice-now-index"),
    voiceNowCategory: document.getElementById("voice-now-category"),
    voiceNowTitle: document.getElementById("voice-now-title"),
    voiceNowDescription: document.getElementById("voice-now-description"),
    voiceNowDate: document.getElementById("voice-now-date"),
    voiceNowDuration: document.getElementById("voice-now-duration"),
    voicePlayer: document.getElementById("voice-player"),
    voicePrevButton: document.getElementById("voice-prev-button"),
    voicePlayToggle: document.getElementById("voice-play-toggle"),
    voiceNextButton: document.getElementById("voice-next-button"),
    voiceAutoplay: document.getElementById("voice-autoplay"),
    voiceLoadStatus: document.getElementById("voice-load-status"),
    voicePlaylistList: document.getElementById("voice-playlist-list"),
    voiceUploadPanel: document.getElementById("voice-upload-panel"),
    voiceRecorderBox: document.getElementById("voice-recorder-box"),
    voiceRecordButton: document.getElementById("voice-record-button"),
    voiceRecordStatus: document.getElementById("voice-record-status"),
    voiceRecordPreview: document.getElementById("voice-record-preview"),
    voiceUploadForm: document.getElementById("voice-upload-form"),
    voiceTitle: document.getElementById("voice-title"),
    voiceCategory: document.getElementById("voice-category"),
    voiceDate: document.getElementById("voice-date"),
    voiceDescription: document.getElementById("voice-description"),
    voiceFile: document.getElementById("voice-file"),
    voiceFileHint: document.getElementById("voice-file-hint"),
    voiceUploadError: document.getElementById("voice-upload-error"),
    voiceUploadSubmit: document.getElementById("voice-upload-submit"),
    pdfPreviewDialog: document.getElementById("pdf-preview-dialog"),
    pdfPreviewTitle: document.getElementById("pdf-preview-title"),
    pdfPreviewFrame: document.getElementById("pdf-preview-frame"),
    pdfPreviewDownload: document.getElementById("pdf-preview-download"),
    contentManagerDialog: document.getElementById("content-manager-dialog"),
    contentManagerStatus: document.getElementById("content-manager-status"),
    contentManagerError: document.getElementById("content-manager-error"),
    contentManagerExport: document.getElementById("content-manager-export"),
    contentManagerRecords: document.getElementById("content-manager-records"),
    contentManagerEmpty: document.getElementById("content-manager-empty"),
    demoDialog: document.getElementById("demo-dialog"),
    demoTitle: document.getElementById("demo-title"),
    demoDescription: document.getElementById("demo-description"),
    demoVideoFrame: document.getElementById("demo-video-frame"),
    tourDialog: document.getElementById("tour-dialog"),
    tourIllustration: document.getElementById("tour-illustration"),
    tourStepCount: document.getElementById("tour-step-count"),
    tourSlideTitle: document.getElementById("tour-slide-title"),
    tourSlideDescription: document.getElementById("tour-slide-description"),
    tourProgress: document.getElementById("tour-progress"),
    tourToggle: document.getElementById("tour-toggle"),
    learningSection: document.getElementById("my-learning"),
    learningGrid: document.getElementById("learning-grid"),
    learningEmpty: document.getElementById("learning-empty"),
    learningIntro: document.getElementById("learning-intro"),
    playerSection: document.getElementById("course-player"),
    authDialog: document.getElementById("auth-dialog"),
    authForm: document.getElementById("auth-form"),
    authName: document.getElementById("auth-name"),
    nameField: document.getElementById("name-field"),
    authEmail: document.getElementById("auth-email"),
    authPassword: document.getElementById("auth-password"),
    authError: document.getElementById("auth-error"),
    authTitle: document.getElementById("auth-title"),
    authDescription: document.getElementById("auth-description"),
    authEyebrow: document.getElementById("auth-eyebrow"),
    authSubmit: document.getElementById("auth-submit"),
    authSwitchPrompt: document.getElementById("auth-switch-prompt"),
    authSwitchButton: document.getElementById("auth-switch-button"),
    signInButton: document.getElementById("sign-in-button"),
    getStartedButton: document.getElementById("get-started-button"),
    accountChip: document.getElementById("account-chip"),
    accountMenuToggle: document.getElementById("account-menu-toggle"),
    accountMenu: document.getElementById("account-menu-dialog"),
    accountGreeting: document.getElementById("account-greeting"),
    accountMenuAvatar: document.getElementById("account-menu-avatar"),
    accountName: document.getElementById("account-name"),
    accountEmail: document.getElementById("account-email"),
    accountRoleBadge: document.getElementById("account-role-badge"),
    accountAccessBadge: document.getElementById("account-access-badge"),
    accountAdminLink: document.getElementById("account-admin-link"),
    accountAvatar: document.getElementById("account-avatar"),
    signOutButton: document.getElementById("sign-out-button"),
    doubtGate: document.getElementById("doubt-auth-gate"),
    doubtSignInButton: document.getElementById("doubt-sign-in"),
    doubtWorkspace: document.getElementById("doubt-workspace"),
    doubtForm: document.getElementById("doubt-form"),
    doubtName: document.getElementById("doubt-name"),
    doubtTopic: document.getElementById("doubt-topic"),
    doubtQuestion: document.getElementById("doubt-question"),
    doubtImage: document.getElementById("doubt-image"),
    doubtImagePreview: document.getElementById("doubt-image-preview"),
    doubtImagePreviewImg: document.getElementById("doubt-image-preview-img"),
    doubtImageClear: document.getElementById("doubt-image-clear"),
    doubtFormError: document.getElementById("doubt-form-error"),
    doubtSubmit: document.getElementById("doubt-submit"),
    doubtRoleNote: document.getElementById("doubt-role-note"),
    doubtSearch: document.getElementById("doubt-search"),
    doubtFilters: document.getElementById("doubt-filters"),
    doubtLoadStatus: document.getElementById("doubt-load-status"),
    doubtList: document.getElementById("doubt-list"),
    doubtEmpty: document.getElementById("doubt-empty"),
    enquiryForm: document.getElementById("enquiry-form"),
    enquiryName: document.getElementById("enquiry-name"),
    enquiryContact: document.getElementById("enquiry-contact"),
    enquiryMessage: document.getElementById("enquiry-message"),
    enquiryError: document.getElementById("enquiry-error"),
    enquiryDraftLink: document.getElementById("enquiry-draft-link"),
    lessonList: document.getElementById("lesson-list"),
    videoFrame: document.getElementById("video-frame"),
    lessonTitle: document.getElementById("lesson-title"),
    lessonCountLabel: document.getElementById("lesson-count-label"),
    progressCount: document.getElementById("progress-count"),
    progressFill: document.getElementById("progress-fill"),
    completeLessonButton: document.getElementById("complete-lesson-button"),
    toastRegion: document.getElementById("toast-region"),
    primaryNav: document.getElementById("primary-nav"),
    menuToggle: document.getElementById("menu-toggle"),
    menuBackdrop: document.getElementById("menu-backdrop"),
    drawerClose: document.getElementById("drawer-close"),
    themeToggle: document.getElementById("theme-toggle"),
    languageToggle: document.getElementById("language-toggle")
  };
  const mediaSections = {
    pdfs: {
      grid: elements.pdfGrid,
      filters: elements.pdfFilters,
      search: elements.pdfSearch,
      empty: elements.pdfEmpty,
      emptyKey: "media.emptyPdfs"
    }
  };
  let contentDatabasePromise;

  function openContentDatabase() {
    if (!window.indexedDB) {
      const error = new Error("IndexedDB is unavailable.");
      error.name = "NotSupportedError";
      return Promise.reject(error);
    }
    if (!contentDatabasePromise) {
      contentDatabasePromise = new Promise((resolve, reject) => {
        const request = window.indexedDB.open("pcstudio-content-manager", 1);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains("uploads")) {
            database.createObjectStore("uploads", { keyPath: "id" });
          }
        };
        request.onerror = () => reject(request.error || new Error(t("contentManager.storageUnavailable")));
        request.onblocked = () => reject(new Error(t("contentManager.storageUnavailable")));
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => {
            database.close();
            contentDatabasePromise = null;
          };
          resolve(database);
        };
      }).catch((error) => {
        contentDatabasePromise = null;
        throw error;
      });
    }
    return contentDatabasePromise;
  }

  async function withUploadStore(mode, operation) {
    const database = await openContentDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("uploads", mode);
      const request = operation(transaction.objectStore("uploads"));
      let result;
      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () => reject(request.error || new Error(t("contentManager.storageFailed", { error: "" })));
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error || new Error(t("contentManager.storageFailed", { error: "" })));
      transaction.onabort = () => reject(transaction.error || new Error(t("contentManager.storageFailed", { error: "" })));
    });
  }

  function readContentUploads() {
    return withUploadStore("readonly", (store) => store.getAll());
  }

  function writeContentUpload(record) {
    return withUploadStore("readwrite", (store) => store.put(record));
  }

  function getContentStorageError(error, isRead = false) {
    if (error?.name === "QuotaExceededError") return t("contentManager.insufficientStorage");
    if (["NotSupportedError", "SecurityError", "InvalidStateError"].includes(error?.name)) {
      return t("contentManager.storageUnavailable");
    }
    if (isRead) return t("contentManager.storageReadFailed");
    return t("contentManager.storageFailed", { error: error?.message || t("error.generic") });
  }

  function isSupportedUploadFile(file, type) {
    const extensions = {
      videos: [".mp4", ".m4v", ".webm", ".mov", ".ogv"],
      audio: [".mp3", ".m4a", ".wav", ".ogg", ".oga", ".opus", ".aac", ".flac", ".webm"],
      pdfs: [".pdf"]
    };
    const allowedExtensions = extensions[type];
    if (!allowedExtensions) return false;
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    const expectedMime = type === "pdfs" ? "application/pdf" : type === "videos" ? "video/" : "audio/";
    return file.size > 0
      && allowedExtensions.includes(extension)
      && (!file.type || file.type.toLowerCase().startsWith(expectedMime));
  }

  function createUploadId() {
    if (!window.crypto || typeof window.crypto.getRandomValues !== "function") {
      const error = new Error("Secure browser randomness is unavailable.");
      error.name = "NotSupportedError";
      throw error;
    }
    return Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (byte) => (
      byte.toString(16).padStart(2, "0")
    )).join("");
  }

  async function ensureBrowserStorage(file) {
    if (!navigator.storage || typeof navigator.storage.estimate !== "function") return;
    const { quota, usage } = await navigator.storage.estimate();
    if (Number.isFinite(quota) && Number.isFinite(usage) && file.size > quota - usage) {
      const error = new Error("The browser does not have enough available storage.");
      error.name = "QuotaExceededError";
      throw error;
    }
  }

  window.addEventListener("pagehide", () => {
    state.mediaObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    state.mediaObjectUrls = [];
    if (state.doubtImageUrl) URL.revokeObjectURL(state.doubtImageUrl);
    state.doubtImageUrl = null;
    clearVoiceRecording();
  });

  function readPreference(key, fallback) {
    try {
      return window.localStorage.getItem(key) || fallback;
    } catch (error) {
      console.error(`Could not read saved setting "${key}".`, error);
      return fallback;
    }
  }

  function savePreference(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      console.error(`Could not save setting "${key}".`, error);
    }
  }

  function applyStaticTranslations() {
    document.documentElement.lang = state.language;
    document.title = t("page.title");
    document.querySelector('meta[name="description"]').content = t("page.description");
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
      element.placeholder = t(element.dataset.i18nPlaceholder);
    });
    document.querySelectorAll("[data-i18n-title]").forEach((element) => {
      element.title = t(element.dataset.i18nTitle);
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
      element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
    });
    elements.languageToggle.textContent = t("language.label");
    elements.languageToggle.title = t("language.toggle");
    elements.themeToggle.setAttribute("aria-label", t(state.theme === "dark" ? "theme.light" : "theme.dark"));
    elements.themeToggle.title = t(state.theme === "dark" ? "theme.light" : "theme.dark");
    elements.themeToggle.textContent = state.theme === "dark" ? "☀" : "☾";
    elements.menuToggle.setAttribute("aria-label", t(elements.primaryNav.classList.contains("is-open") ? "menu.close" : "menu.open"));
    elements.menuBackdrop.setAttribute("aria-label", t("menu.close"));
    updateAuthCopy();
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    elements.themeToggle.setAttribute("aria-label", t(state.theme === "dark" ? "theme.light" : "theme.dark"));
    elements.themeToggle.title = t(state.theme === "dark" ? "theme.light" : "theme.dark");
    elements.themeToggle.textContent = state.theme === "dark" ? "☀" : "☾";
    document.querySelector('meta[name="theme-color"]').content = state.theme === "dark" ? "#101713" : "#f8f8f5";
  }

  function applyBrandConfig() {
    document.querySelectorAll("[data-config-link]").forEach((link) => {
      const key = link.dataset.configLink;
      if (!Object.prototype.hasOwnProperty.call(config, key)) {
        throw new Error(`Missing brand configuration value: ${key}`);
      }
      const value = config[key];
      if (!value) {
        link.removeAttribute("href");
        link.setAttribute("aria-disabled", "true");
        link.tabIndex = 0;
        link.title = t("toast.linkUnavailable");
        link.classList.add("is-placeholder");
        return;
      }
      const parsedUrl = new URL(value, window.location.href);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error(`Unsupported URL protocol for brand link: ${key}`);
      }
      link.href = parsedUrl.href;
      link.removeAttribute("aria-disabled");
      link.removeAttribute("tabindex");
      link.removeAttribute("title");
      link.classList.remove("is-placeholder");
    });
  }

  function setLanguage(language, persist = true) {
    if (!Object.prototype.hasOwnProperty.call(translations, language)) {
      throw new Error(`Unsupported language: ${language}`);
    }
    state.language = language;
    applyStaticTranslations();
    if (persist) savePreference("pcstudio-language", language);
    renderCategories();
    renderCourses();
    renderDemoClasses();
    if (state.mediaLibraryError) renderMediaError();
    else if (state.mediaLibrary) renderMediaLibrary();
    if (elements.contentManagerDialog.open) renderContentManagerState();
    renderMyCourses();
    if (state.user) {
      updateAccountUI();
      renderDoubts();
      renderVoicePlaylist();
      renderVideoPlaylist();
      renderAdminAccessPanel();
    } else {
      renderVoiceAccess();
      renderVideoAccess();
      renderPdfAccess();
      renderCourseConsentUI();
    }
    if (state.activeCourse) {
      document.getElementById("player-course-category").textContent = getCategoryLabel(state.activeCourse.category);
      document.getElementById("player-course-title").textContent = getCourseCopy(state.activeCourse).title;
      elements.lessonCountLabel.textContent = t("course.lessonDuration", {
        count: state.lessons.length,
        duration: formatDuration(state.activeCourse.duration)
      });
      renderLessons();
      const activeLesson = state.lessons.find((lesson) => lesson.id === state.activeLessonId);
      if (activeLesson) elements.lessonTitle.textContent = getLessonTitle(activeLesson);
      updateCompleteLessonButton();
    }
    if (elements.tourDialog.open) renderTourStep();
    if (elements.authDialog.open) updateAuthCopy();
  }

  function setTheme(theme, persist = true) {
    if (!["light", "dark"].includes(theme)) throw new Error(`Unsupported theme: ${theme}`);
    state.theme = theme;
    applyTheme();
    if (persist) savePreference("pcstudio-theme", theme);
  }

  let checkoutScriptPromise;
  let toastTimer;

  async function api(url, options = {}) {
    const requestOptions = {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    };
    const response = await fetch(url, requestOptions);
    const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload.error;
      const localized = message
        ? translations[state.language].errors[message] || message
        : t("error.generic");
      const error = new Error(localized);
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function showToast(message, isError = false) {
    window.clearTimeout(toastTimer);
    elements.toastRegion.replaceChildren();
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " is-error" : ""}`;
    toast.setAttribute("role", isError ? "alert" : "status");
    toast.textContent = message;
    elements.toastRegion.append(toast);
    toastTimer = window.setTimeout(() => toast.remove(), 4800);
  }

  function prepareEnquiry(event) {
    event.preventDefault();
    elements.enquiryError.hidden = true;
    elements.enquiryError.textContent = "";
    elements.enquiryDraftLink.hidden = true;
    elements.enquiryDraftLink.removeAttribute("href");
    [elements.enquiryName, elements.enquiryContact, elements.enquiryMessage]
      .forEach((field) => field.removeAttribute("aria-invalid"));

    const name = elements.enquiryName.value.trim();
    const contact = elements.enquiryContact.value.trim();
    const message = elements.enquiryMessage.value.trim();
    const isValidEmail = (value) => /^[^\s@]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(value);
    const contactDigits = contact.replace(/\D/g, "").length;
    const isValidPhone = /^\+?[\d().\s-]+$/.test(contact) && contactDigits >= 7 && contactDigits <= 15;
    let invalidField;
    let errorKey;

    if (name.length < 2 || name.length > 80) {
      invalidField = elements.enquiryName;
      errorKey = "contact.invalidName";
    } else if (!isValidEmail(contact) && !isValidPhone) {
      invalidField = elements.enquiryContact;
      errorKey = "contact.invalidContact";
    } else if (message.length < 10 || message.length > 2000) {
      invalidField = elements.enquiryMessage;
      errorKey = "contact.invalidMessage";
    }

    const configuredEmail = typeof config.CONTACT_EMAIL === "string" ? config.CONTACT_EMAIL.trim() : "";
    if (!errorKey && !configuredEmail) errorKey = "contact.emailNotConfigured";
    if (!errorKey && !isValidEmail(configuredEmail)) {
      errorKey = "contact.invalidConfiguredEmail";
    }

    if (errorKey) {
      const errorMessage = t(errorKey);
      elements.enquiryError.textContent = errorMessage;
      elements.enquiryError.hidden = false;
      if (invalidField) {
        invalidField.setAttribute("aria-invalid", "true");
        invalidField.focus();
      }
      showToast(errorMessage, true);
      return;
    }

    const subject = encodeURIComponent(t("contact.emailSubject", { name }));
    const body = encodeURIComponent([
      `${t("contact.name")}: ${name}`,
      `${t("contact.emailOrPhone")}: ${contact}`,
      "",
      message
    ].join("\n"));
    elements.enquiryDraftLink.href = `mailto:${configuredEmail}?subject=${subject}&body=${body}`;
    elements.enquiryDraftLink.hidden = false;
    showToast(t("contact.draftReady"));
  }

  function formatPrice(priceInr) {
    return new Intl.NumberFormat(state.language === "hi" ? "hi-IN" : "en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(priceInr);
  }

  function getInitials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    const isRegister = mode === "register";
    elements.nameField.hidden = !isRegister;
    elements.authName.required = isRegister;
    elements.authPassword.autocomplete = isRegister ? "new-password" : "current-password";
    updateAuthCopy();
    elements.authError.hidden = true;
    elements.authError.textContent = "";
    elements.authForm.reset();
  }

  function updateAuthCopy() {
    const isRegister = state.authMode === "register";
    elements.authTitle.textContent = t(isRegister ? "auth.registerTitle" : "auth.loginTitle");
    elements.authDescription.textContent = t(isRegister ? "auth.registerDescription" : "auth.loginDescription");
    elements.authEyebrow.textContent = t(isRegister ? "auth.registerEyebrow" : "auth.welcomeBack");
    elements.authSubmit.querySelector("[data-i18n]").textContent = t(isRegister ? "auth.createAccount" : "auth.signIn");
    elements.authSwitchPrompt.textContent = t(isRegister ? "auth.alreadyAccount" : "auth.newHere");
    elements.authSwitchButton.textContent = t(isRegister ? "auth.signIn" : "auth.createAccount");
  }

  function openAuth(mode = "login") {
    setAuthMode(mode);
    if (!elements.authDialog.open) elements.authDialog.showModal();
    window.setTimeout(() => (mode === "register" ? elements.authName : elements.authEmail).focus(), 0);
  }

  function closeAccountMenu() {
    if (!elements.accountMenu || !elements.accountMenuToggle) return;
    if (elements.accountMenu.open) elements.accountMenu.close();
    elements.accountMenuToggle.setAttribute("aria-expanded", "false");
  }

  function updateAccountUI() {
    const signedIn = Boolean(state.user);
    elements.signInButton.hidden = signedIn;
    elements.getStartedButton.hidden = signedIn;
    elements.accountChip.hidden = !signedIn;
    closeAccountMenu();
    renderDoubtAccess();
    renderVoiceAccess();
    renderVideoAccess();
    renderPdfAccess();
    renderCourseConsentUI();
    if (!signedIn) return;
    const initials = getInitials(state.user.name);
    const isAdmin = state.user.role === "admin";
    elements.accountName.textContent = state.user.name;
    if (elements.accountGreeting) {
      elements.accountGreeting.textContent = t("profile.greeting", { name: state.user.name });
    }
    elements.accountEmail.textContent = isAdmin
      ? "Founder/CEO · The PCStudio"
      : state.user.email;
    const setAvatarContent = (node) => {
      node.replaceChildren();
      if (isAdmin) {
        const img = document.createElement("img");
        img.className = "avatar-photo";
        img.src = "/media/admin-profile-avatar.png?v=1";
        img.alt = state.user.name;
        img.addEventListener("error", () => {
          node.textContent = initials;
        }, { once: true });
        node.append(img);
      } else {
        node.textContent = initials;
      }
    };
    setAvatarContent(elements.accountAvatar);
    setAvatarContent(elements.accountMenuAvatar);
    elements.accountRoleBadge.textContent = t(isAdmin ? "adminAccess.adminRole" : "adminAccess.studentRole");
    elements.accountRoleBadge.className = `admin-access-badge ${isAdmin ? "is-approved" : "is-pending"}`;
    if (isAdmin) {
      elements.accountAccessBadge.hidden = true;
      elements.accountAdminLink.hidden = false;
    } else {
      const access = state.user.courseAccess || "approved";
      elements.accountAccessBadge.hidden = false;
      elements.accountAccessBadge.textContent = t(`adminAccess.${access}`);
      elements.accountAccessBadge.className = `admin-access-badge is-${access}`;
      elements.accountAdminLink.hidden = true;
    }
    elements.learningIntro.textContent = t("learning.greeting", { name: state.user.name.split(/\s+/)[0] });
  }

  function createCategoryButton(category) {
    const button = document.createElement("button");
    button.className = "category-chip";
    button.type = "button";
    button.textContent = t(category.translationKey);
    button.setAttribute("aria-pressed", String(state.activeCategory === category.value));
    button.addEventListener("click", () => applyCourseFilter(category.value, ""));
    return button;
  }

  function renderCategories() {
    elements.categoryList.replaceChildren();
    courseFilters.forEach((category) => {
      elements.categoryList.append(createCategoryButton(category));
    });
  }

  function matchesCourseFilter(course) {
    const filter = courseFilters.find((item) => item.value === state.activeCategory);
    if (!filter || filter.value === "All") return true;
    if (filter.courseIds) return filter.courseIds.includes(course.id);
    if (filter.category) return course.category === filter.category;
    if (filter.freeOnly) return course.isFree === true;
    return true;
  }

  function getCourseSearchBlob(course) {
    const enCopy = translations.en?.courses?.[course.id] || {};
    const hiCopy = translations.hi?.courses?.[course.id] || {};
    const enCat = translations.en?.categories?.[course.category] || course.category;
    const hiCat = translations.hi?.categories?.[course.category] || course.category;
    const enLevel = translations.en?.levels?.[course.level] || course.level;
    const hiLevel = translations.hi?.levels?.[course.level] || course.level;
    return [
      course.id, course.title, course.subtitle, course.category, course.level,
      enCopy.title, enCopy.subtitle, hiCopy.title, hiCopy.subtitle,
      enCat, hiCat, enLevel, hiLevel
    ].filter(Boolean).join(" ").toLowerCase();
  }

  function getMatchingHeaderCourses(rawQuery) {
    const query = rawQuery.trim().toLowerCase();
    if (!query) return [];
    const pool = state.allCourses.length > 0 ? state.allCourses : state.courses;
    return pool.filter((course) => getCourseSearchBlob(course).includes(query));
  }

  function hideHeaderSearchResults() {
    if (!elements.headerSearchResults) return;
    elements.headerSearchResults.hidden = true;
    elements.courseSearch.setAttribute("aria-expanded", "false");
  }

  function renderHeaderSearchResults(rawQuery) {
    if (!elements.headerSearchResults) return;
    const query = rawQuery.trim();
    if (!query) {
      elements.headerSearchResults.replaceChildren();
      hideHeaderSearchResults();
      return;
    }

    const matches = getMatchingHeaderCourses(query);
    elements.headerSearchResults.replaceChildren();
    if (matches.length === 0) {
      const empty = document.createElement("p");
      empty.className = "header-search-empty";
      empty.textContent = t("search.noMatch", { query });
      elements.headerSearchResults.append(empty);
    } else {
      matches.forEach((course) => {
        const localized = getCourseCopy(course);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "header-search-item";
        button.setAttribute("role", "option");
        button.dataset.searchCourseId = course.id;

        const info = document.createElement("span");
        info.className = "header-search-item-info";
        const title = document.createElement("span");
        title.className = "header-search-item-title";
        title.textContent = localized.title;
        const meta = document.createElement("span");
        meta.className = "header-search-item-meta";
        meta.textContent = `${getCategoryLabel(course.category)} · ${getLevelLabel(course.level)}`;
        info.append(title, meta);

        const price = document.createElement("span");
        price.className = "header-search-item-price";
        price.textContent = formatPrice(course.priceInr);

        button.append(info, price);
        elements.headerSearchResults.append(button);
      });
    }
    elements.headerSearchResults.hidden = false;
    elements.courseSearch.setAttribute("aria-expanded", "true");
  }

  function focusCourseInGrid(courseId) {
    hideHeaderSearchResults();
    state.activeCategory = "All";
    const pool = state.allCourses.length > 0 ? state.allCourses : state.courses;
    const course = pool.find((item) => item.id === courseId);
    if (course) {
      const localized = getCourseCopy(course);
      state.query = localized.title;
      elements.courseSearch.value = localized.title;
    }
    state.courses = pool;
    renderCategories();
    renderCourses();
    const targetCard = courseId
      ? elements.courseGrid.querySelector(`[data-course-id="${courseId}"]`)?.closest(".course-card")
      : elements.courseGrid.querySelector(".course-card");
    const scrollTarget = targetCard || document.getElementById("courses");
    scrollTarget.scrollIntoView({ behavior: "smooth", block: "center" });
    if (targetCard) {
      targetCard.classList.add("is-search-highlight");
      window.setTimeout(() => targetCard.classList.remove("is-search-highlight"), 2600);
    }
  }

  function createCourseCard(course, options = {}) {
    const card = document.createElement("article");
    card.className = "course-card";

    const art = document.createElement("div");
    art.className = `course-art ${course.color}`;
    art.setAttribute("aria-hidden", "true");
    const badge = document.createElement("span");
    badge.className = "course-badge";
    badge.textContent = getCategoryLabel(course.category);
    const symbol = document.createElement("span");
    symbol.className = "course-symbol";
    symbol.textContent = course.icon;
    art.append(badge, symbol);
    if (course.discountPercent > 0) {
      const offerBadge = document.createElement("span");
      offerBadge.className = "course-offer-badge";
      offerBadge.textContent = t("course.discountBadge", { percent: course.discountPercent });
      art.append(offerBadge);
    }

    const content = document.createElement("div");
    content.className = "course-content";
    const meta = document.createElement("div");
    meta.className = "course-meta";
    const details = document.createElement("span");
    details.textContent = `${getLevelLabel(course.level)} · ${formatDuration(course.duration)}`;
    const lessonCount = document.createElement("span");
    lessonCount.textContent = t("course.lessons", { count: course.lessonsCount });
    meta.append(details, lessonCount);

    const title = document.createElement("h3");
    const localized = getCourseCopy(course);
    title.textContent = localized.title;
    const description = document.createElement("p");
    description.className = "course-description";
    description.textContent = localized.subtitle;
    const validity = document.createElement("p");
    validity.className = "course-validity";
    validity.textContent = t("course.validity", { days: course.validityDays });

    const instructor = document.createElement("div");
    instructor.className = "instructor-row";
    const courseMark = document.createElement("span");
    courseMark.className = "instructor-avatar";
    courseMark.setAttribute("aria-hidden", "true");
    courseMark.textContent = "▶";
    const courseInfo = document.createElement("span");
    courseInfo.textContent = t("course.learnAtYourPace");
    instructor.append(courseMark, courseInfo);

    const bottom = document.createElement("div");
    bottom.className = "course-card-bottom";
    if (options.progress !== undefined) {
      const progressWrap = document.createElement("div");
      progressWrap.className = "progress-mini";
      const progressLabel = document.createElement("div");
      progressLabel.className = "progress-mini-label";
      const completed = Number(options.progress) || 0;
      const percent = Math.round((completed / course.lessonsCount) * 100);
      progressLabel.innerHTML = `<span>${t("course.progress", { total: course.lessonsCount, completed })}</span><span>${percent}%</span>`;
      const track = document.createElement("span");
      track.className = "progress-track";
      const fill = document.createElement("progress");
      fill.className = "progress-meter";
      fill.max = 100;
      fill.value = Math.min(100, Math.round((completed / course.lessonsCount) * 100));
      fill.setAttribute("aria-label", t("course.progressAria", { percent: fill.value }));
      track.append(fill);
      progressWrap.append(progressLabel, track);
      bottom.append(progressWrap);
    } else {
      const price = document.createElement("div");
      price.className = "course-price";
      const currentPrice = document.createElement("strong");
      currentPrice.className = "course-price-current";
      currentPrice.textContent = formatPrice(course.priceInr);
      price.append(currentPrice);
      if (course.mrpInr > course.priceInr) {
        const priceDetails = document.createElement("span");
        priceDetails.className = "course-price-details";
        const mrp = document.createElement("del");
        mrp.textContent = t("course.mrp", { price: formatPrice(course.mrpInr) });
        const discount = document.createElement("span");
        discount.className = "course-discount";
        discount.textContent = t("course.discountBadge", { percent: course.discountPercent });
        priceDetails.append(mrp, discount);
        price.append(priceDetails);
      }
      const priceNote = document.createElement("small");
      priceNote.textContent = t("course.oneTime");
      price.append(priceNote);
      const button = document.createElement("button");
      button.className = "button button-dark";
      button.type = "button";
      button.dataset.courseAction = course.enrolled ? "learn" : "buy";
      button.dataset.courseId = course.id;
      button.textContent = `${t(course.enrolled ? "course.enrolled" : "course.buy")} →`;
      bottom.append(price, button);
    }

    content.append(meta, title, description, validity, instructor);
    if (options.progress !== undefined) {
      const action = document.createElement("button");
      action.className = "button button-dark";
      action.type = "button";
      action.dataset.courseAction = "learn";
      action.dataset.courseId = course.id;
      action.textContent = `${t("course.enrolled")} →`;
      bottom.append(action);
    }
    content.append(bottom);
    card.append(art, content);
    return card;
  }

  function renderCourses() {
    const query = state.query.trim().toLowerCase();
    const pool = state.allCourses.length > 0 ? state.allCourses : state.courses;
    const courses = pool.filter((course) => {
      const matchesCategory = matchesCourseFilter(course);
      return matchesCategory && (!query || getCourseSearchBlob(course).includes(query));
    });

    elements.courseGrid.replaceChildren();
    courses.forEach((course) => {
      const card = createCourseCard(course);
      card.dataset.reveal = "";
      elements.courseGrid.append(card);
    });
    elements.emptyCourses.hidden = courses.length > 0;
    const showingFreeResources = state.activeCategory === "Free Resources";
    elements.emptyCoursesMessage.textContent = t(showingFreeResources ? "courses.emptyFree" : "courses.empty");
    elements.emptyCoursesFreeLink.hidden = !showingFreeResources;
    observeReveal(elements.courseGrid.querySelectorAll("[data-reveal]"));
  }

  function createDemoCard(demo) {
    const card = document.createElement("article");
    card.className = "demo-card";
    card.dataset.reveal = "";
    const visual = document.createElement("div");
    visual.className = "demo-card-visual";
    visual.dataset.category = demo.category;
    const badge = document.createElement("span");
    badge.className = "demo-free-badge";
    badge.textContent = t("demo.eyebrow");
    const play = document.createElement("span");
    play.className = "demo-play-mark";
    play.setAttribute("aria-hidden", "true");
    play.textContent = "▶";
    const duration = document.createElement("span");
    duration.className = "demo-duration";
    duration.textContent = demo.id === "pcstudio-introduction"
      ? t("duration.videoPreview")
      : formatDuration(demo.duration);
    visual.append(badge, play, duration);

    const content = document.createElement("div");
    content.className = "demo-card-content";
    const category = document.createElement("p");
    category.className = "eyebrow";
    category.textContent = getCategoryLabel(demo.category);
    const title = document.createElement("h3");
    const localized = getDemoCopy(demo);
    title.textContent = localized.title;
    const description = document.createElement("p");
    description.textContent = localized.description;
    const button = document.createElement("button");
    button.className = "demo-watch-button";
    button.type = "button";
    button.dataset.demoId = demo.id;
    button.textContent = t("hero.freeClass");
    button.setAttribute("aria-label", t("demo.watchAria", { title: localized.title }));
    content.append(category, title, description, button);
    card.append(visual, content);
    return card;
  }

  function renderDemoClasses() {
    elements.demoGrid.replaceChildren();
    state.demoClasses.forEach((demo) => elements.demoGrid.append(createDemoCard(demo)));
    observeReveal(elements.demoGrid.querySelectorAll("[data-reveal]"));
  }

  function getMediaText(item, key) {
    const localizedKey = state.language === "hi" ? `${key}Hi` : key;
    return item[localizedKey] || item[key] || "";
  }

  function createMediaEntry(record) {
    const validTypes = new Set(["pdfs", "videos", "audio"]);
    if (!validTypes.has(record.type) || typeof record.id !== "string" || typeof record.title !== "string") {
      throw new Error("A saved upload has invalid metadata.");
    }

    let src;
    let storage;
    if (record.sourceUrl) {
      const source = new URL(record.sourceUrl);
      if (source.protocol !== "https:") throw new Error("A saved upload has an invalid URL.");
      src = source.href;
      storage = "url";
    } else if (record.blob instanceof Blob) {
      src = URL.createObjectURL(record.blob);
      state.mediaObjectUrls.push(src);
      storage = "indexeddb";
    } else {
      throw new Error("A saved upload has no file or URL source.");
    }

    return {
      id: record.id,
      fileName: record.fileName || record.title,
      title: record.title,
      description: record.description || "",
      category: record.category || (record.type === "pdfs" ? "General Resources" : ""),
      date: record.date || record.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
      badge: record.badge || "",
      src,
      storage
    };
  }

  function renderContentManagerState() {
    const uploads = state.localUploads;
    const storageError = state.contentStorageError;
    elements.contentManagerStatus.textContent = storageError
      ? getContentStorageError(storageError, true)
      : t("contentManager.savedCount", { count: uploads.length });
    elements.contentManagerError.hidden = !storageError;
    elements.contentManagerError.textContent = storageError ? getContentStorageError(storageError, true) : "";
    elements.contentManagerEmpty.hidden = uploads.length > 0;
    elements.contentManagerRecords.replaceChildren();

    const typeLabels = {
      videos: t("contentManager.typeVideo"),
      pdfs: t("contentManager.typePdf"),
      audio: t("contentManager.typeAudio")
    };
    uploads.forEach((record) => {
      const row = document.createElement("li");
      row.className = "content-manager-record";
      const title = document.createElement("span");
      title.textContent = `${typeLabels[record.type] || record.type}: ${record.title}`;
      const source = document.createElement("span");
      source.textContent = record.sourceUrl
        ? t("contentManager.storageUrl")
        : `${t("contentManager.storageFile")} · ${record.fileName}`;
      row.append(title, source);
      elements.contentManagerRecords.append(row);
    });

    const canSaveLocal = Boolean(state.mediaLibrary) && !state.mediaLibraryError && !storageError;
    const isAdmin = state.user?.role === "admin";
    document.querySelectorAll(".content-manager-form").forEach((form) => {
      const type = form.dataset.contentType;
      const button = form.querySelector("button[type='submit']");
      if (!button) return;
      button.disabled = type === "pdfs" ? !canSaveLocal : !(canSaveLocal || isAdmin);
    });
    elements.contentManagerExport.disabled = !state.mediaLibrary || state.mediaLibraryError;
  }

  function formatMediaDate(date) {
    const value = new Date(`${date}T12:00:00`);
    if (Number.isNaN(value.getTime())) return date;
    return new Intl.DateTimeFormat(state.language === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(value);
  }

  function formatMediaDuration(seconds) {
    const totalSeconds = Math.floor(seconds);
    return t("media.durationValue", {
      minutes: Math.floor(totalSeconds / 60),
      seconds: String(totalSeconds % 60).padStart(2, "0")
    });
  }

  function createMediaPlayer(type, item) {
    const player = document.createElement(type === "videos" ? "video" : "audio");
    player.controls = true;
    player.preload = "metadata";
    player.title = t(type === "videos" ? "media.videoPlayerTitle" : "media.audioPlayerTitle", {
      title: getMediaText(item, "title")
    });
    if (type === "videos") player.playsInline = true;

    const duration = document.createElement("span");
    duration.className = "media-card-duration";
    duration.textContent = t("media.durationLoading");
    player.addEventListener("loadedmetadata", () => {
      duration.textContent = Number.isFinite(player.duration)
        ? formatMediaDuration(player.duration)
        : t("media.durationUnavailable");
    }, { once: true });
    player.addEventListener("error", () => {
      duration.textContent = t("media.durationUnavailable");
      showToast(t("media.playbackFailed"), true);
    }, { once: true });
    player.src = encodeURI(item.src);
    return { player, duration };
  }

  function createMediaCard(type, item) {
    const card = document.createElement("article");
    card.className = "media-card";
    card.dataset.mediaId = item.id;
    card.dataset.mediaType = type;
    card.dataset.reveal = "";

    const visual = document.createElement("div");
    visual.className = `media-card-visual media-card-visual-${type}`;
    const badge = document.createElement("span");
    badge.className = "media-card-badge";
    badge.textContent = item.badge === "Free"
      ? t("contentManager.badgeFree")
      : item.badge === "New"
        ? t("contentManager.badgeNew")
        : type === "pdfs" ? "PDF" : type === "videos" ? "VIDEO" : "AUDIO";

    if (type === "videos") {
      const { player, duration } = createMediaPlayer(type, item);
      visual.append(player, badge, duration);
    } else {
      const icon = document.createElement("span");
      icon.className = "media-card-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = type === "pdfs" ? "▤" : "♫";
      visual.append(icon, badge);
    }

    const content = document.createElement("div");
    content.className = "media-card-content";
    const category = document.createElement("p");
    category.className = "eyebrow media-card-category";
    category.textContent = getCategoryLabel(item.category);
    const title = document.createElement("h3");
    title.className = "media-card-title";
    title.textContent = getMediaText(item, "title") || item.fileName;
    const description = document.createElement("p");
    description.className = "media-card-description";
    description.textContent = getMediaText(item, "description");

    const date = document.createElement("time");
    date.className = "media-card-date";
    date.dateTime = item.date;
    date.textContent = t("media.addedOn", { date: formatMediaDate(item.date) });
    content.append(category, title, description, date);

    if (type === "audio") {
      const { player, duration } = createMediaPlayer(type, item);
      content.append(duration, player);
    }

    if (type === "pdfs") {
      const actions = document.createElement("div");
      actions.className = "media-card-actions";
      const preview = document.createElement("button");
      preview.className = "button button-dark";
      preview.type = "button";
      preview.dataset.mediaPreview = "true";
      preview.dataset.mediaId = item.id;
      preview.textContent = t("media.preview");

      const download = document.createElement("a");
      download.className = "button button-outline";
      download.href = encodeURI(item.src);
      download.download = item.fileName;
      download.textContent = t("media.download");
      actions.append(preview, download);
      content.append(actions);
    }

    card.append(visual, content);
    return card;
  }

  function updateMediaCardCopy(card, type, item) {
    const title = getMediaText(item, "title") || item.fileName;
    card.querySelector(".media-card-category").textContent = getCategoryLabel(item.category);
    card.querySelector(".media-card-title").textContent = title;
    card.querySelector(".media-card-description").textContent = getMediaText(item, "description");
    const badge = card.querySelector(".media-card-badge");
    badge.textContent = item.badge === "Free"
      ? t("contentManager.badgeFree")
      : item.badge === "New"
        ? t("contentManager.badgeNew")
        : type === "pdfs" ? "PDF" : type === "videos" ? "VIDEO" : "AUDIO";
    const date = card.querySelector(".media-card-date");
    date.textContent = t("media.addedOn", { date: formatMediaDate(item.date) });

    const player = card.querySelector("video, audio");
    if (player) {
      player.title = t(type === "videos" ? "media.videoPlayerTitle" : "media.audioPlayerTitle", { title });
      const duration = card.querySelector(".media-card-duration");
      duration.textContent = Number.isFinite(player.duration)
        ? formatMediaDuration(player.duration)
        : player.error
          ? t("media.durationUnavailable")
          : t("media.durationLoading");
    }

    const preview = card.querySelector("[data-media-preview]");
    if (preview) preview.textContent = t("media.preview");
    const download = card.querySelector(".media-card-actions a");
    if (download) download.textContent = t("media.download");
  }

  function renderMediaSection(type) {
    const section = mediaSections[type];
    const items = state.mediaLibrary[type];
    const categories = ["All", ...new Set(items.map((item) => item.category).filter(Boolean))];
    if (!categories.includes(state.mediaCategory[type])) state.mediaCategory[type] = "All";

    const filterButtons = Array.from(section.filters.querySelectorAll("[data-media-category]"));
    const existingCategories = filterButtons.map((button) => button.dataset.mediaCategory);
    if (section.filters.dataset.language !== state.language
        || JSON.stringify(existingCategories) !== JSON.stringify(categories)) {
      section.filters.replaceChildren();
      categories.forEach((category) => {
        const button = document.createElement("button");
        button.className = "category-chip";
        button.type = "button";
        button.dataset.mediaCategory = category;
        section.filters.append(button);
      });
      section.filters.dataset.language = state.language;
    }
    section.filters.querySelectorAll("[data-media-category]").forEach((button) => {
      const category = button.dataset.mediaCategory;
      button.textContent = category === "All" ? t("category.all") : getCategoryLabel(category);
      button.setAttribute("aria-pressed", String(state.mediaCategory[type] === category));
    });

    if (section.grid.dataset.mediaRendered !== "true") {
      section.grid.replaceChildren();
      section.grid.dataset.mediaRendered = "true";
    }
    const existingIds = new Set(Array.from(section.grid.querySelectorAll(".media-card"), (card) => card.dataset.mediaId));
    const newCards = items.filter((item) => !existingIds.has(item.id)).map((item) => createMediaCard(type, item));
    newCards.forEach((card) => section.grid.prepend(card));
    observeReveal(newCards);

    const query = state.mediaQuery[type].trim().toLowerCase();
    const visibleIds = new Set(items.filter((item) => {
      const matchesCategory = state.mediaCategory[type] === "All" || item.category === state.mediaCategory[type];
      const searchable = [
        item.title, item.titleHi, item.description, item.descriptionHi,
        item.category, getCategoryLabel(item.category), item.fileName
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    }).map((item) => item.id));
    section.grid.querySelectorAll(".media-card").forEach((card) => {
      const item = items.find((entry) => entry.id === card.dataset.mediaId);
      if (!item) return;
      updateMediaCardCopy(card, type, item);
      card.hidden = !visibleIds.has(item.id);
    });
    section.empty.hidden = visibleIds.size > 0;
    section.empty.textContent = items.length === 0
      ? t(section.emptyKey)
      : t("media.noSearchResults");
  }

  function renderMediaLibrary() {
    Object.keys(mediaSections).forEach(renderMediaSection);
  }

  function renderMediaError() {
    Object.values(mediaSections).forEach((section) => {
      section.grid.replaceChildren();
      section.filters.replaceChildren();
      section.empty.textContent = t("media.loadFailed");
      section.empty.hidden = false;
    });
  }

  function renderPdfAccess() {
    const signedIn = Boolean(state.user);
    if (elements.pdfGate) elements.pdfGate.hidden = signedIn;
    if (elements.pdfWorkspace) elements.pdfWorkspace.hidden = !signedIn;
    if (!signedIn) {
      if (elements.pdfPreviewDialog?.open) elements.pdfPreviewDialog.close();
      if (elements.pdfGrid) {
        elements.pdfGrid.replaceChildren();
        delete elements.pdfGrid.dataset.mediaRendered;
      }
      if (elements.pdfFilters) {
        elements.pdfFilters.replaceChildren();
        delete elements.pdfFilters.dataset.language;
      }
      if (elements.pdfEmpty) elements.pdfEmpty.hidden = true;
    }
  }

  function renderCourseConsentUI() {
    const signedIn = Boolean(state.user);
    const isAdmin = signedIn && state.user.role === "admin";
    if (elements.adminAccessPanel) elements.adminAccessPanel.hidden = !isAdmin;
    if (!elements.courseConsentBanner) return;

    if (signedIn && !isAdmin && state.user.courseAccess && state.user.courseAccess !== "approved") {
      const blocked = state.user.courseAccess === "blocked";
      elements.courseConsentBanner.hidden = false;
      elements.courseConsentBanner.classList.toggle("is-blocked", blocked);
      elements.courseConsentBanner.textContent = t(
        blocked ? "adminAccess.studentBlockedBanner" : "adminAccess.studentPendingBanner"
      );
    } else {
      elements.courseConsentBanner.hidden = true;
      elements.courseConsentBanner.textContent = "";
    }
  }

  function renderAdminAccessPanel() {
    if (!elements.adminAccessPanel || !state.user || state.user.role !== "admin") return;
    elements.adminRequireConsent.checked = Boolean(state.requireCourseConsent);
    elements.adminAccessStatus.textContent = state.adminAccessLoadFailed ? t("adminAccess.loadFailed") : "";
    elements.adminUserList.replaceChildren();

    state.adminUsers.forEach((user) => {
      const row = document.createElement("li");
      row.className = "admin-user-row";

      const info = document.createElement("div");
      info.className = "admin-user-info";
      const name = document.createElement("span");
      name.className = "admin-user-name";
      name.textContent = `${user.name} · ${t(user.role === "admin" ? "adminAccess.adminRole" : "adminAccess.studentRole")}`;
      const email = document.createElement("span");
      email.className = "admin-user-email";
      email.textContent = user.email;
      info.append(name, email);

      const actions = document.createElement("div");
      actions.className = "admin-user-actions";
      const badge = document.createElement("span");
      badge.className = `admin-access-badge is-${user.courseAccess}`;
      badge.textContent = t(`adminAccess.${user.courseAccess}`);
      actions.append(badge);

      if (user.role !== "admin") {
        [
          { value: "approved", key: "adminAccess.approve", cls: "button-dark" },
          { value: "pending", key: "adminAccess.setPending", cls: "button-outline" },
          { value: "blocked", key: "adminAccess.block", cls: "button-outline voice-track-delete" }
        ].forEach((opt) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `button ${opt.cls}`;
          btn.dataset.accessUserId = String(user.id);
          btn.dataset.accessValue = opt.value;
          btn.disabled = user.courseAccess === opt.value;
          btn.textContent = t(opt.key);
          actions.append(btn);
        });
      }

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "button button-outline";
      resetBtn.dataset.resetUserId = String(user.id);
      resetBtn.dataset.resetUserEmail = user.email;
      resetBtn.textContent = t("password.resetButton");
      actions.append(resetBtn);

      row.append(info, actions);
      elements.adminUserList.append(row);
    });
  }

  async function loadAdminUsers() {
    if (!state.user || state.user.role !== "admin") {
      state.adminUsers = [];
      state.adminAccessLoadFailed = false;
      renderCourseConsentUI();
      return;
    }
    state.adminAccessLoadFailed = false;
    elements.adminAccessStatus.textContent = t("adminAccess.loading");
    try {
      const result = await api("/api/admin/users");
      state.requireCourseConsent = Boolean(result.requireCourseConsent);
      state.adminUsers = Array.isArray(result.users) ? result.users : [];
      renderAdminAccessPanel();
    } catch (error) {
      console.error("Could not load admin users.", error);
      state.adminAccessLoadFailed = true;
      renderAdminAccessPanel();
    }
  }

  async function loadMediaLibrary() {
    if (!state.user) {
      state.mediaLibrary = null;
      state.mediaLibraryError = false;
      renderPdfAccess();
      renderContentManagerState();
      return;
    }
    try {
      const result = await api("/api/media-library");
      if (!result || !Object.keys(mediaSections).every((type) => Array.isArray(result[type]))) {
        throw new Error("The media manifest has an unexpected format.");
      }
      state.mediaLibrary = result;
      state.mediaLibraryError = false;
    } catch (error) {
      console.error("Could not load the media library.", error);
      state.mediaLibraryError = true;
      renderMediaError();
      renderContentManagerState();
      showToast(t("media.loadFailed"), true);
      return;
    }

    try {
      state.localUploads = await readContentUploads();
      state.localUploads.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)));
      state.localUploads.forEach((record) => {
        state.mediaLibrary[record.type].push(createMediaEntry(record));
      });
    } catch (error) {
      console.error("Could not load browser-local uploads.", error);
      state.contentStorageError = error;
    }
    renderMediaLibrary();
    renderContentManagerState();
  }

  function openContentManager() {
    renderContentManagerState();
    if (!elements.contentManagerDialog.open) elements.contentManagerDialog.showModal();
    const firstField = elements.contentManagerDialog.querySelector(".content-manager-form input:not([type='file'])");
    if (firstField && !firstField.disabled) firstField.focus();
  }

  function setContentManagerError(message) {
    elements.contentManagerError.textContent = message;
    elements.contentManagerError.hidden = !message;
  }

  function setDefaultVideoDate() {
    const input = document.querySelector("#video-upload-form [name='date']");
    const now = new Date();
    input.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  async function handleContentUpload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const type = form.dataset.contentType;
    const file = form.elements.namedItem("file").files[0] || null;
    const rawUrl = form.elements.namedItem("url").value.trim();
    const title = form.elements.namedItem("title").value.trim();

    if (file && rawUrl) {
      setContentManagerError(t("contentManager.chooseSource"));
      return;
    }
    if (!file && !rawUrl) {
      setContentManagerError(t("contentManager.sourceRequired"));
      return;
    }
    if (file && !isSupportedUploadFile(file, type)) {
      setContentManagerError(t("contentManager.invalidFile"));
      return;
    }

    if (file && !rawUrl && (type === "audio" || type === "videos")) {
      if (!state.user || state.user.role !== "admin") {
        setContentManagerError(t("contentManager.adminRequiredForPlaylist"));
        return;
      }
      const maxSize = type === "audio" ? 25 * 1024 * 1024 : 150 * 1024 * 1024;
      if (file.size > maxSize) {
        setContentManagerError(t(type === "audio" ? "voice.fileTooLarge" : "vplaylist.fileTooLarge"));
        return;
      }

      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const category = type === "videos"
        ? form.elements.namedItem("category").value.trim() || "Daily Videos"
        : form.elements.namedItem("topic").value.trim() || "Voice Notes";
      const date = type === "videos" ? (form.elements.namedItem("date").value || today) : today;
      const endpoint = type === "audio" ? "/api/voice-notes" : "/api/video-playlist";
      const headers = type === "audio"
        ? {
          "Content-Type": file.type || "application/octet-stream",
          "X-Voice-Note-Title": encodeURIComponent(title),
          "X-Voice-Note-Category": encodeURIComponent(category),
          "X-Voice-Note-Date": encodeURIComponent(date),
          "X-Voice-Note-Description": "",
          "X-Voice-Note-Filename": encodeURIComponent(file.name)
        }
        : {
          "Content-Type": file.type || "application/octet-stream",
          "X-Video-Title": encodeURIComponent(title),
          "X-Video-Category": encodeURIComponent(category),
          "X-Video-Date": encodeURIComponent(date),
          "X-Video-Description": "",
          "X-Video-Filename": encodeURIComponent(file.name)
        };

      const submitButton = form.querySelector("button[type='submit']");
      submitButton.disabled = true;
      setContentManagerError("");
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          credentials: "same-origin",
          headers,
          body: file
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = data.error;
          throw new Error(message ? translations[state.language].errors[message] || message : t("error.generic"));
        }
        state.mediaCategory[type] = "All";
        if (type === "audio") {
          state.voiceActiveId = data.voiceNote?.id || null;
          await loadVoiceNotes();
          elements.contentManagerStatus.textContent = t("contentManager.audioUploadedToPlaylist");
          showToast(t("contentManager.audioUploadedToPlaylist"));
        } else {
          state.videoActiveId = data.video?.id || null;
          await loadVideoPlaylist();
          elements.contentManagerStatus.textContent = t("contentManager.videoUploadedToPlaylist");
          showToast(t("contentManager.videoUploadedToPlaylist"));
        }
        form.reset();
        if (type === "videos") setDefaultVideoDate();
      } catch (error) {
        setContentManagerError(error.message);
      } finally {
        submitButton.disabled = false;
      }
      return;
    }

    let sourceUrl = null;
    if (rawUrl) {
      try {
        const parsedUrl = new URL(rawUrl);
        if (parsedUrl.protocol !== "https:") throw new Error("HTTPS is required.");
        sourceUrl = parsedUrl.href;
      } catch {
        setContentManagerError(t("contentManager.invalidUrl"));
        return;
      }
    }

    let id;
    try {
      id = createUploadId();
    } catch (error) {
      setContentManagerError(getContentStorageError(error));
      return;
    }

    const category = type === "videos"
      ? form.elements.namedItem("category").value.trim()
      : type === "audio"
        ? form.elements.namedItem("topic").value.trim()
        : "General Resources";
    const now = new Date();
    const record = {
      id,
      type,
      title,
      description: type === "pdfs" ? form.elements.namedItem("description").value.trim() : "",
      category,
      date: type === "videos"
        ? form.elements.namedItem("date").value
        : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
      badge: type === "pdfs" ? form.elements.namedItem("badge").value : "",
      fileName: file?.name || new URL(sourceUrl).pathname.split("/").pop() || title,
      mimeType: file?.type || "",
      sourceUrl,
      blob: file,
      createdAt: now.toISOString()
    };

    const submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = true;
    setContentManagerError("");
    let item;
    try {
      if (file) await ensureBrowserStorage(file);
      item = createMediaEntry(record);
      await writeContentUpload(record);
    } catch (error) {
      if (item?.storage === "indexeddb") {
        URL.revokeObjectURL(item.src);
        state.mediaObjectUrls = state.mediaObjectUrls.filter((url) => url !== item.src);
      }
      setContentManagerError(getContentStorageError(error));
      submitButton.disabled = false;
      return;
    }

    state.localUploads.unshift(record);
    if (!Array.isArray(state.mediaLibrary[type])) state.mediaLibrary[type] = [];
    state.mediaLibrary[type].unshift(item);
    if (mediaSections[type]) renderMediaSection(type);
    renderContentManagerState();
    elements.contentManagerStatus.textContent = t("contentManager.itemSaved");
    form.reset();
    if (type === "videos") setDefaultVideoDate();
    if (state.contentStorageError || !state.mediaLibrary || state.mediaLibraryError) {
      submitButton.disabled = true;
    }
  }

  function exportUpdatedMediaLibrary() {
    if (!state.mediaLibrary || state.mediaLibraryError) {
      setContentManagerError(t("media.loadFailed"));
      return;
    }
    try {
      const exported = {
        generatedAt: new Date().toISOString(),
        localUploadNote: "Binary files uploaded here remain in this browser's IndexedDB and are not embedded. Copy those files into the matching assets folder and set src before deploying this manifest.",
        videos: [],
        audio: [],
        pdfs: []
      };
      Object.keys(mediaSections).forEach((type) => {
        exported[type] = state.mediaLibrary[type].map((item) => {
          const { src, storage, ...metadata } = item;
          if (storage === "indexeddb") {
            return { ...metadata, src: null, storage: "indexeddb-local" };
          }
          if (storage === "url") return { ...metadata, src, storage: "https-url" };
          return { ...metadata, src };
        });
      });

      const json = new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(json);
      const link = document.createElement("a");
      link.className = "sr-only";
      link.href = url;
      link.download = "pcstudio-media-library.json";
      link.textContent = t("contentManager.export");
      elements.contentManagerDialog.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setContentManagerError("");
      elements.contentManagerStatus.textContent = t("contentManager.exported");
    } catch (error) {
      console.error("Could not export the media manifest.", error);
      setContentManagerError(t("contentManager.exportFailed"));
    }
  }

  function openPdfPreview(mediaId) {
    const pdf = state.mediaLibrary?.pdfs.find((item) => item.id === mediaId);
    if (!pdf) {
      showToast(t("media.loadFailed"), true);
      return;
    }
    const title = getMediaText(pdf, "title");
    elements.pdfPreviewTitle.textContent = title;
    elements.pdfPreviewFrame.title = t("media.previewFrameTitle");
    elements.pdfPreviewFrame.src = encodeURI(pdf.src);
    elements.pdfPreviewDownload.href = encodeURI(pdf.src);
    elements.pdfPreviewDownload.download = pdf.fileName;
    elements.pdfPreviewDialog.showModal();
  }

  async function applyCourseFilter(category, query) {
    state.activeCategory = category;
    state.query = query;
    elements.courseSearch.value = query;
    renderCategories();
    try {
      await refreshCatalog();
      document.getElementById("courses").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      showToast(error.message, true);
    }
  }

  function openDemo(demoId) {
    const demo = state.demoClasses.find((item) => item.id === demoId);
    if (!demo) {
      showToast(t("toast.demoUnavailable"), true);
      return;
    }
    const localized = getDemoCopy(demo);
    elements.demoTitle.textContent = localized.title;
    elements.demoDescription.textContent = localized.description;
    elements.demoVideoFrame.replaceChildren();
    if (demo.videoUrl) {
      const video = document.createElement("video");
      video.title = t("demo.videoTitle", { title: localized.title });
      video.src = demo.videoUrl;
      video.controls = true;
      video.preload = "auto";
      video.playsInline = true;
      video.addEventListener("error", () => {
        showToast(t("toast.demoLoadFailed"), true);
      }, { once: true });
      elements.demoVideoFrame.append(video);
    } else {
      const iframe = document.createElement("iframe");
      iframe.title = t("demo.videoTitle", { title: localized.title });
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(demo.videoId)}?rel=0`;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allowFullscreen = true;
      elements.demoVideoFrame.append(iframe);
    }
    elements.demoDialog.showModal();
    const video = elements.demoVideoFrame.querySelector("video");
    if (video) {
      video.play().catch((error) => {
        if (error.name === "AbortError") return;
        if (error.name === "NotAllowedError") {
          showToast(t("toast.demoPlayBlocked"), false);
          return;
        }
        showToast(t("toast.demoPlayFailed"), true);
      });
    }
  }

  function renderTourStep() {
    const steps = getTourSteps();
    const step = steps[state.tourIndex];
    if (!step) return;
    elements.tourIllustration.textContent = step.icon;
    elements.tourStepCount.textContent = `${String(state.tourIndex + 1).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
    elements.tourSlideTitle.textContent = step.title;
    elements.tourSlideDescription.textContent = step.description;
    elements.tourProgress.value = Math.round(((state.tourIndex + 1) / steps.length) * 100);
  }

  function stopTourTimer() {
    window.clearInterval(state.tourTimer);
    state.tourTimer = null;
  }

  function advanceTour() {
    if (state.tourIndex >= getTourSteps().length - 1) {
      stopTourTimer();
      elements.tourToggle.textContent = t("tour.replay");
      elements.tourToggle.setAttribute("aria-label", t("tour.replay"));
      return;
    }
    state.tourIndex += 1;
    renderTourStep();
  }

  function startTour() {
    stopTourTimer();
    state.tourIndex = 0;
    renderTourStep();
    elements.tourToggle.textContent = t("tour.pause");
    elements.tourToggle.setAttribute("aria-label", t("tour.pause"));
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      state.tourTimer = window.setInterval(advanceTour, 5000);
    } else {
      elements.tourToggle.textContent = t("tour.play");
    }
  }

  function toggleTour() {
    if (state.tourTimer) {
      stopTourTimer();
      elements.tourToggle.textContent = t("tour.resume");
      elements.tourToggle.setAttribute("aria-label", t("tour.resume"));
      return;
    }
    if (state.tourIndex >= getTourSteps().length - 1) {
      startTour();
      return;
    }
    elements.tourToggle.textContent = t("tour.pause");
    elements.tourToggle.setAttribute("aria-label", t("tour.pause"));
    state.tourTimer = window.setInterval(advanceTour, 5000);
  }

  function openTour() {
    startTour();
    elements.tourDialog.showModal();
  }

  function observeReveal(targets) {
    if (!revealObserver) {
      targets.forEach((target) => target.classList.add("is-visible"));
      return;
    }
    targets.forEach((target) => revealObserver.observe(target));
  }

  const revealObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" })
    : null;

  function setupReveal() {
    observeReveal(document.querySelectorAll("[data-reveal]"));
  }

  function renderMyCourses() {
    elements.learningGrid.replaceChildren();
    state.myCourses.forEach((course) => {
      elements.learningGrid.append(createCourseCard(course, { progress: course.completedLessons }));
    });
    elements.learningEmpty.hidden = state.myCourses.length > 0;
  }

  function showLearning() {
    closePlayer(false);
    if (!state.user) {
      openAuth("login");
      showToast(t("toast.signInToLearn"));
      return;
    }
    renderMyCourses();
    elements.learningSection.hidden = false;
    elements.learningSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function refreshMyCourses() {
    if (!state.user) {
      state.myCourses = [];
      return;
    }
    const result = await api("/api/me");
    state.user = result.user;
    state.myCourses = result.courses;
    updateAccountUI();
    renderMyCourses();
  }

  function closePlayer(scrollToLearning = true) {
    elements.playerSection.hidden = true;
    elements.videoFrame.replaceChildren();
    state.activeCourse = null;
    state.lessons = [];
    state.activeLessonId = null;
    elements.learningSection.hidden = !state.learningWasVisibleBeforePlayer;
    state.learningWasVisibleBeforePlayer = false;
    if (scrollToLearning && !elements.learningSection.hidden) {
      elements.learningSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function openCourse(courseId) {
    if (!state.user) {
      state.pendingCourseId = courseId;
      openAuth("login");
      showToast(t("toast.signInToContinue"));
      return;
    }
    try {
      const result = await api(`/api/courses/${encodeURIComponent(courseId)}/lessons`);
      state.learningWasVisibleBeforePlayer = !elements.learningSection.hidden;
      state.activeCourse = result.course;
      state.lessons = result.lessons;
      elements.learningSection.hidden = true;
      elements.playerSection.hidden = false;
      document.getElementById("player-course-category").textContent = getCategoryLabel(result.course.category);
      document.getElementById("player-course-title").textContent = getCourseCopy(result.course).title;
      elements.lessonCountLabel.textContent = t("course.lessonDuration", {
        count: result.lessons.length,
        duration: formatDuration(result.course.duration)
      });
      renderLessons();
      const firstIncomplete = result.lessons.find((lesson) => !lesson.completed) || result.lessons[0];
      if (firstIncomplete) selectLesson(firstIncomplete.id);
      elements.playerSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      showToast(error.message, true);
    }
  }

  function renderLessons() {
    elements.lessonList.replaceChildren();
    state.lessons.forEach((lesson, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = `lesson-item${lesson.completed ? " is-complete" : ""}`;
      button.dataset.lessonId = lesson.id;
      button.setAttribute("aria-current", String(state.activeLessonId === lesson.id));

      const status = document.createElement("span");
      status.className = "lesson-status";
      status.setAttribute("aria-hidden", "true");
      status.textContent = lesson.completed ? "✓" : String(index + 1);
      const title = document.createElement("span");
      title.className = "lesson-title";
      title.textContent = getLessonTitle(lesson);
      const duration = document.createElement("span");
      duration.className = "lesson-duration";
      duration.textContent = lesson.duration;
      button.append(status, title, duration);
      button.addEventListener("click", () => selectLesson(lesson.id));
      item.append(button);
      elements.lessonList.append(item);
    });
    updateProgress();
  }

  function selectLesson(lessonId) {
    const lesson = state.lessons.find((item) => item.id === lessonId);
    if (!lesson) return;
    state.activeLessonId = lessonId;
    elements.lessonTitle.textContent = getLessonTitle(lesson);
    elements.videoFrame.replaceChildren();
    const iframe = document.createElement("iframe");
    iframe.title = t("player.videoTitle", { title: getLessonTitle(lesson) });
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(lesson.videoId)}?rel=0`;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allowFullscreen = true;
    elements.videoFrame.append(iframe);
    updateCompleteLessonButton();
    renderLessons();
  }

  function updateCompleteLessonButton() {
    const lesson = state.lessons.find((item) => item.id === state.activeLessonId);
    const completed = Boolean(lesson?.completed);
    elements.completeLessonButton.disabled = !lesson || completed;
    elements.completeLessonButton.querySelector("[data-i18n]").textContent = t(
      completed ? "player.completed" : "player.complete"
    );
  }

  function updateProgress() {
    const completed = state.lessons.filter((lesson) => lesson.completed).length;
    const total = state.lessons.length;
    elements.progressCount.textContent = t("course.progress", { total, completed });
    elements.progressFill.value = total ? Math.round((completed / total) * 100) : 0;
    elements.progressFill.setAttribute("aria-valuetext", t("course.progress", { total, completed }));
  }

  async function completeActiveLesson() {
    const lesson = state.lessons.find((item) => item.id === state.activeLessonId);
    if (!lesson || lesson.completed) return;
    elements.completeLessonButton.disabled = true;
    try {
      const result = await api(`/api/lessons/${encodeURIComponent(lesson.id)}/complete`, { method: "POST" });
      lesson.completed = true;
      updateCompleteLessonButton();
      renderLessons();
      await refreshMyCourses();
      showToast(t(result.completedLessons === result.totalLessons ? "toast.courseComplete" : "toast.progressSaved"));
    } catch (error) {
      elements.completeLessonButton.disabled = false;
      showToast(error.message, true);
    }
  }

  async function loadCheckoutScript() {
    if (window.Razorpay) return;
    if (!checkoutScriptPromise) {
      checkoutScriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error(t("toast.checkoutLoadFailed")));
        document.head.append(script);
      });
    }
    return checkoutScriptPromise;
  }

  async function buyCourse(courseId) {
    const course = state.courses.find((item) => item.id === courseId);
    if (!course) return;
    if (!state.user) {
      state.pendingCourseId = courseId;
      openAuth("login");
      showToast(t("toast.signInToEnroll"));
      return;
    }
    if (course.enrolled) {
      await openCourse(courseId);
      return;
    }
    if (!state.paymentConfig.paymentsEnabled) {
      showToast(t("toast.checkoutUnavailable"), true);
      return;
    }

    const button = document.querySelector(`[data-course-id="${courseId}"]`);
    if (button) {
      button.disabled = true;
      button.textContent = t("course.preparing");
    }

    try {
      await loadCheckoutScript();
      const order = await api("/api/payments/order", {
        method: "POST",
        body: JSON.stringify({ courseId })
      });
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "The PCStudio",
        description: getCourseCopy(order.course).title,
        order_id: order.orderId,
        prefill: { name: state.user.name, email: state.user.email },
        notes: { courseId: order.course.id },
        theme: { color: "#376651" },
        method: { upi: true, card: true, netbanking: true, wallet: true },
        handler: async (paymentResponse) => {
          try {
            await api("/api/payments/verify", {
              method: "POST",
              body: JSON.stringify(paymentResponse)
            });
            await refreshCatalog();
            await refreshMyCourses();
            showToast(t("toast.enrolled"));
            await openCourse(courseId);
          } catch (error) {
            showToast(t("toast.paymentPending", { error: error.message }), true);
          }
        },
        modal: {
          ondismiss: () => {
            if (button) {
              button.disabled = false;
              button.textContent = `${t("course.buy")} →`;
            }
          }
        }
      });
      checkout.open();
    } catch (error) {
      if (button) {
        button.disabled = false;
        button.textContent = `${t("course.buy")} →`;
      }
      showToast(error.message, true);
    }
  }

  async function refreshCatalog() {
    const result = await api("/api/courses");
    state.allCourses = result.courses;
    state.courses = result.courses;
    renderCourses();
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatRecordingClock(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  function setDefaultVoiceDate() {
    if (!elements.voiceDate) return;
    const now = new Date();
    elements.voiceDate.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function stopVoiceRecorderStream() {
    window.clearInterval(state.voiceRecordTimer);
    state.voiceRecordTimer = null;
    if (state.voiceRecorder && state.voiceRecorder.state !== "inactive") {
      state.voiceRecorder.stop();
    }
    state.voiceRecorder?.stream?.getTracks().forEach((track) => track.stop());
    state.voiceRecorder = null;
    if (elements.voiceRecordButton) {
      elements.voiceRecordButton.classList.remove("is-recording");
      elements.voiceRecordButton.textContent = t("voice.recordStart");
    }
  }

  function clearVoiceRecording() {
    stopVoiceRecorderStream();
    if (state.voiceRecordPreviewUrl) URL.revokeObjectURL(state.voiceRecordPreviewUrl);
    state.voiceRecordPreviewUrl = null;
    state.voiceRecordedBlob = null;
    state.voiceRecordedFileName = "";
    state.voiceRecordChunks = [];
    if (elements.voiceRecordPreview) {
      elements.voiceRecordPreview.pause();
      elements.voiceRecordPreview.removeAttribute("src");
      elements.voiceRecordPreview.hidden = true;
    }
    if (elements.voiceRecordStatus) elements.voiceRecordStatus.textContent = "";
  }

  function toggleVoiceRecording() {
    if (state.voiceRecorder && state.voiceRecorder.state === "recording") {
      stopVoiceRecorderStream();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder !== "function") {
      elements.voiceUploadError.textContent = t("voice.recordDenied");
      elements.voiceUploadError.hidden = false;
      return;
    }

    elements.voiceUploadError.hidden = true;
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      const mimeType = window.MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : window.MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType ? new window.MediaRecorder(stream, { mimeType }) : new window.MediaRecorder(stream);
      state.voiceRecorder = recorder;
      state.voiceRecordChunks = [];
      state.voiceRecordStartedAt = Date.now();
      elements.voiceRecordButton.classList.add("is-recording");
      elements.voiceRecordButton.textContent = t("voice.recordStop");
      elements.voiceRecordStatus.textContent = t("voice.recording", { time: "00:00" });
      state.voiceRecordTimer = window.setInterval(() => {
        elements.voiceRecordStatus.textContent = t("voice.recording", {
          time: formatRecordingClock(Date.now() - state.voiceRecordStartedAt)
        });
      }, 500);

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) state.voiceRecordChunks.push(event.data);
      });
      recorder.addEventListener("stop", () => {
        stream.getTracks().forEach((track) => track.stop());
        window.clearInterval(state.voiceRecordTimer);
        state.voiceRecordTimer = null;
        elements.voiceRecordButton.classList.remove("is-recording");
        elements.voiceRecordButton.textContent = t("voice.recordStart");
        if (state.voiceRecordChunks.length === 0) return;
        const type = recorder.mimeType || "audio/webm";
        const ext = type.includes("ogg") ? ".ogg" : type.includes("mp4") ? ".m4a" : ".webm";
        const blob = new Blob(state.voiceRecordChunks, { type });
        state.voiceRecordedBlob = blob;
        state.voiceRecordedFileName = `voice-note-${Date.now()}${ext}`;
        if (state.voiceRecordPreviewUrl) URL.revokeObjectURL(state.voiceRecordPreviewUrl);
        state.voiceRecordPreviewUrl = URL.createObjectURL(blob);
        elements.voiceRecordPreview.src = state.voiceRecordPreviewUrl;
        elements.voiceRecordPreview.hidden = false;
        elements.voiceFile.value = "";
        elements.voiceRecordStatus.textContent = t("voice.recordedReady", { size: formatFileSize(blob.size) });
      });
      recorder.start();
    }).catch(() => {
      elements.voiceUploadError.textContent = t("voice.recordDenied");
      elements.voiceUploadError.hidden = false;
    });
  }

  function getFilteredVoiceNotes() {
    const query = state.mediaQuery.audio.trim().toLowerCase();
    return state.voiceNotes.filter((note) => {
      const matchesCategory = state.mediaCategory.audio === "All" || note.category === state.mediaCategory.audio;
      const searchable = [
        note.title, note.titleHi, note.description, note.descriptionHi,
        note.category, getCategoryLabel(note.category), note.fileName
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
  }

  function updateVoiceTransportButtons() {
    const isPlaying = !elements.voicePlayer.paused && !elements.voicePlayer.ended;
    elements.voicePlayToggle.textContent = t(isPlaying ? "voice.pause" : "voice.play");
    const filtered = getFilteredVoiceNotes();
    const hasTracks = filtered.length > 0;
    elements.voicePrevButton.disabled = !hasTracks;
    elements.voicePlayToggle.disabled = !hasTracks;
    elements.voiceNextButton.disabled = !hasTracks;
  }

  function selectVoiceTrack(noteId, autoPlay = false) {
    const filtered = getFilteredVoiceNotes();
    const list = filtered.length > 0 ? filtered : state.voiceNotes;
    const index = list.findIndex((item) => item.id === noteId);
    const note = index >= 0 ? list[index] : list[0];
    if (!note) {
      state.voiceActiveId = null;
      elements.voicePlayer.pause();
      elements.voicePlayer.removeAttribute("src");
      elements.voicePlayer.load();
      elements.voiceNowTitle.textContent = t("voice.selectTrack");
      elements.voiceNowDescription.textContent = "";
      elements.voiceNowDate.textContent = "";
      elements.voiceNowDuration.textContent = "";
      elements.voiceNowCategory.textContent = t("voice.playlistLabel");
      elements.voiceNowIndex.textContent = "00 / 00";
      elements.voiceNowBadge.textContent = "PLAYLIST";
      updateVoiceTransportButtons();
      return;
    }

    const displayIndex = index >= 0 ? index + 1 : 1;
    const isSameTrack = state.voiceActiveId === note.id && elements.voicePlayer.getAttribute("src") === note.audioUrl;
    state.voiceActiveId = note.id;
    elements.voiceNowTitle.textContent = getMediaText(note, "title") || note.fileName;
    elements.voiceNowDescription.textContent = getMediaText(note, "description");
    elements.voiceNowCategory.textContent = getCategoryLabel(note.category);
    elements.voiceNowDate.dateTime = note.date;
    elements.voiceNowDate.textContent = t("media.addedOn", { date: formatMediaDate(note.date) });
    elements.voiceNowIndex.textContent = `${String(displayIndex).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
    elements.voiceNowBadge.textContent = note.isSeed ? "AUDIO" : t("voice.nowPlaying").toUpperCase();
    if (!isSameTrack) {
      elements.voiceNowDuration.textContent = formatFileSize(note.sizeBytes);
      elements.voicePlayer.src = note.audioUrl;
    }

    elements.voicePlaylistList.querySelectorAll(".voice-track-row").forEach((row) => {
      const active = Number(row.dataset.voiceId) === note.id;
      row.classList.toggle("is-active", active);
      const btn = row.querySelector(".voice-track-play");
      if (btn) btn.setAttribute("aria-current", String(active));
    });

    if (autoPlay) {
      elements.voicePlayer.play().catch((error) => {
        if (error?.name === "AbortError" || error?.name === "NotAllowedError") return;
        showToast(t("media.playbackFailed"), true);
      });
    }
    updateVoiceTransportButtons();
  }

  function stepVoiceTrack(delta) {
    const filtered = getFilteredVoiceNotes();
    if (filtered.length === 0) return;
    const currentIndex = filtered.findIndex((item) => item.id === state.voiceActiveId);
    const nextIndex = currentIndex < 0
      ? 0
      : (currentIndex + delta + filtered.length) % filtered.length;
    selectVoiceTrack(filtered[nextIndex].id, true);
  }

  function renderVoiceAccess() {
    const signedIn = Boolean(state.user);
    const isAdmin = signedIn && state.user.role === "admin";
    elements.voiceGate.hidden = signedIn;
    elements.voiceWorkspace.hidden = !signedIn;
    elements.voiceUploadPanel.hidden = !isAdmin;
    elements.voiceLayout.classList.toggle("is-student", !isAdmin);
    if (!signedIn) {
      elements.voicePlayer.pause();
      elements.voicePlayer.removeAttribute("src");
      elements.voicePlaylistList.replaceChildren();
      elements.audioFilters.replaceChildren();
      clearVoiceRecording();
      return;
    }
    elements.voiceRoleNote.textContent = t(isAdmin ? "voice.adminRoleNote" : "voice.studentRoleNote");
    if (isAdmin && !elements.voiceDate.value) setDefaultVoiceDate();
    if (isAdmin && (!navigator.mediaDevices || typeof window.MediaRecorder !== "function")) {
      elements.voiceRecorderBox.hidden = true;
    }
  }

  function renderVoicePlaylist() {
    if (!state.user) {
      renderVoiceAccess();
      return;
    }

    const categories = ["All", ...new Set(state.voiceNotes.map((item) => item.category).filter(Boolean))];
    if (!categories.includes(state.mediaCategory.audio)) state.mediaCategory.audio = "All";
    elements.audioFilters.replaceChildren();
    categories.forEach((category) => {
      const button = document.createElement("button");
      button.className = "category-chip";
      button.type = "button";
      button.dataset.voiceCategory = category;
      button.textContent = category === "All" ? t("category.all") : getCategoryLabel(category);
      button.setAttribute("aria-pressed", String(state.mediaCategory.audio === category));
      elements.audioFilters.append(button);
    });

    const filtered = getFilteredVoiceNotes();
    elements.voiceTrackTotal.textContent = t("voice.trackCount", { count: state.voiceNotes.length });
    elements.voiceLoadStatus.textContent = state.voiceLoadFailed ? t("voice.loadFailed") : "";
    elements.voicePlaylistList.replaceChildren();

    const isAdmin = state.user.role === "admin";
    filtered.forEach((note, index) => {
      const row = document.createElement("li");
      row.className = `voice-track-row${note.id === state.voiceActiveId ? " is-active" : ""}`;
      row.dataset.voiceId = String(note.id);

      const playButton = document.createElement("button");
      playButton.className = "voice-track-play";
      playButton.type = "button";
      playButton.dataset.voicePlay = String(note.id);
      playButton.setAttribute("aria-current", String(note.id === state.voiceActiveId));
      playButton.setAttribute("aria-label", t("voice.playAria", { title: getMediaText(note, "title") || note.fileName }));

      const num = document.createElement("span");
      num.className = "voice-track-num";
      num.setAttribute("aria-hidden", "true");
      num.textContent = note.id === state.voiceActiveId ? "♫" : String(index + 1).padStart(2, "0");

      const info = document.createElement("span");
      info.className = "voice-track-info";
      const title = document.createElement("span");
      title.className = "voice-track-title";
      title.textContent = getMediaText(note, "title") || note.fileName;
      const sub = document.createElement("span");
      sub.className = "voice-track-sub";
      const sizeText = formatFileSize(note.sizeBytes);
      sub.textContent = [formatMediaDate(note.date), sizeText].filter(Boolean).join(" · ");
      info.append(title, sub);

      const tag = document.createElement("span");
      tag.className = "voice-track-tag";
      tag.textContent = getCategoryLabel(note.category);

      playButton.append(num, info, tag);
      row.append(playButton);

      if (isAdmin) {
        const deleteButton = document.createElement("button");
        deleteButton.className = "button button-outline voice-track-delete";
        deleteButton.type = "button";
        deleteButton.dataset.voiceDelete = String(note.id);
        deleteButton.textContent = t("voice.delete");
        row.append(deleteButton);
      }

      elements.voicePlaylistList.append(row);
    });

    elements.audioEmpty.hidden = state.voiceLoadFailed || filtered.length > 0;
    if (!elements.audioEmpty.hidden) {
      elements.audioEmpty.textContent = state.voiceNotes.length === 0
        ? t("voice.empty")
        : t("voice.noResults");
    }

    if (filtered.length > 0) {
      const stillVisible = filtered.some((item) => item.id === state.voiceActiveId);
      selectVoiceTrack(stillVisible ? state.voiceActiveId : filtered[0].id, false);
    } else if (state.voiceNotes.length === 0) {
      selectVoiceTrack(null, false);
    } else {
      updateVoiceTransportButtons();
    }
  }

  async function loadVoiceNotes() {
    if (!state.user) {
      state.voiceNotes = [];
      state.voiceActiveId = null;
      state.voiceLoadFailed = false;
      renderVoiceAccess();
      return;
    }
    state.voiceLoadFailed = false;
    elements.voiceLoadStatus.textContent = t("voice.loading");
    try {
      const result = await api("/api/voice-notes");
      if (!result || !Array.isArray(result.voiceNotes)) {
        throw new Error("Unexpected voice notes response format.");
      }
      state.voiceNotes = result.voiceNotes;
      renderVoicePlaylist();
    } catch (error) {
      console.error("Could not load voice note playlist.", error);
      state.voiceNotes = [];
      state.voiceLoadFailed = true;
      renderVoicePlaylist();
    }
  }

  async function handleVoiceUpload(event) {
    event.preventDefault();
    elements.voiceUploadError.hidden = true;
    const title = elements.voiceTitle.value.trim();
    const category = elements.voiceCategory.value.trim() || "Voice Notes";
    const date = elements.voiceDate.value;
    const description = elements.voiceDescription.value.trim();
    const selectedFile = elements.voiceFile.files[0] || null;
    const payloadBlob = selectedFile || state.voiceRecordedBlob;
    const fileName = selectedFile?.name || state.voiceRecordedFileName || "voice-note.webm";

    if (!payloadBlob) {
      elements.voiceUploadError.textContent = t("voice.fileRequired");
      elements.voiceUploadError.hidden = false;
      return;
    }
    if (payloadBlob.size > 25 * 1024 * 1024) {
      elements.voiceUploadError.textContent = t("voice.fileTooLarge");
      elements.voiceUploadError.hidden = false;
      return;
    }

    elements.voiceUploadSubmit.disabled = true;
    elements.voiceUploadSubmit.textContent = t("voice.uploading");
    try {
      const response = await fetch("/api/voice-notes", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": payloadBlob.type || "application/octet-stream",
          "X-Voice-Note-Title": encodeURIComponent(title),
          "X-Voice-Note-Category": encodeURIComponent(category),
          "X-Voice-Note-Date": encodeURIComponent(date),
          "X-Voice-Note-Description": encodeURIComponent(description),
          "X-Voice-Note-Filename": encodeURIComponent(fileName)
        },
        body: payloadBlob
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = data.error;
        throw new Error(message ? translations[state.language].errors[message] || message : t("error.generic"));
      }
      elements.voiceUploadForm.reset();
      elements.voiceCategory.value = "Voice Notes";
      setDefaultVoiceDate();
      elements.voiceFileHint.textContent = t("voice.fileHint");
      clearVoiceRecording();
      state.mediaCategory.audio = "All";
      state.voiceActiveId = data.voiceNote?.id || null;
      await loadVoiceNotes();
      showToast(t("voice.uploaded"));
    } catch (error) {
      elements.voiceUploadError.textContent = error.message;
      elements.voiceUploadError.hidden = false;
    } finally {
      elements.voiceUploadSubmit.disabled = false;
      elements.voiceUploadSubmit.textContent = t("voice.uploadButton");
    }
  }

  async function deleteVoiceNote(noteId) {
    const note = state.voiceNotes.find((item) => item.id === noteId);
    if (!note) return;
    const label = getMediaText(note, "title") || note.fileName;
    if (!window.confirm(t("voice.deleteConfirm", { title: label }))) return;
    try {
      await api(`/api/voice-notes/${noteId}`, { method: "DELETE" });
      if (state.voiceActiveId === noteId) state.voiceActiveId = null;
      await loadVoiceNotes();
      showToast(t("voice.deleted"));
    } catch (error) {
      showToast(error.message, true);
    }
  }

  function setDefaultVideoPlaylistDate() {
    if (!elements.videoPlaylistDate) return;
    const now = new Date();
    elements.videoPlaylistDate.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function getFilteredVideoPlaylist() {
    const query = state.mediaQuery.videos.trim().toLowerCase();
    return state.videoPlaylist.filter((item) => {
      const matchesCategory = state.mediaCategory.videos === "All" || item.category === state.mediaCategory.videos;
      const searchable = [
        item.title, item.titleHi, item.description, item.descriptionHi,
        item.category, getCategoryLabel(item.category), item.fileName
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
  }

  function updateVideoTransportButtons() {
    const isPlaying = !elements.videoPlaylistPlayer.paused && !elements.videoPlaylistPlayer.ended;
    elements.videoPlayToggle.textContent = t(isPlaying ? "voice.pause" : "voice.play");
    const hasTracks = getFilteredVideoPlaylist().length > 0;
    elements.videoPrevButton.disabled = !hasTracks;
    elements.videoPlayToggle.disabled = !hasTracks;
    elements.videoNextButton.disabled = !hasTracks;
  }

  function selectVideoTrack(videoId, autoPlay = false) {
    const filtered = getFilteredVideoPlaylist();
    const list = filtered.length > 0 ? filtered : state.videoPlaylist;
    const index = list.findIndex((item) => item.id === videoId);
    const item = index >= 0 ? list[index] : list[0];
    if (!item) {
      state.videoActiveId = null;
      elements.videoPlaylistPlayer.pause();
      elements.videoPlaylistPlayer.removeAttribute("src");
      elements.videoPlaylistPlayer.load();
      elements.videoNowTitle.textContent = t("vplaylist.selectVideo");
      elements.videoNowDescription.textContent = "";
      elements.videoNowDate.textContent = "";
      elements.videoNowDuration.textContent = "";
      elements.videoNowCategory.textContent = t("vplaylist.playlistLabel");
      elements.videoNowIndex.textContent = "00 / 00";
      elements.videoNowBadge.textContent = "PLAYLIST";
      updateVideoTransportButtons();
      return;
    }

    const displayIndex = index >= 0 ? index + 1 : 1;
    const isSame = state.videoActiveId === item.id && elements.videoPlaylistPlayer.getAttribute("src") === item.videoUrl;
    state.videoActiveId = item.id;
    elements.videoNowTitle.textContent = getMediaText(item, "title") || item.fileName;
    elements.videoNowDescription.textContent = getMediaText(item, "description");
    elements.videoNowCategory.textContent = getCategoryLabel(item.category);
    elements.videoNowDate.dateTime = item.date;
    elements.videoNowDate.textContent = t("media.addedOn", { date: formatMediaDate(item.date) });
    elements.videoNowIndex.textContent = `${String(displayIndex).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
    elements.videoNowBadge.textContent = item.isSeed ? "VIDEO" : t("voice.nowPlaying").toUpperCase();
    if (!isSame) {
      elements.videoNowDuration.textContent = formatFileSize(item.sizeBytes);
      elements.videoPlaylistPlayer.src = item.videoUrl;
    }

    elements.videoPlaylistList.querySelectorAll(".voice-track-row").forEach((row) => {
      const active = Number(row.dataset.videoId) === item.id;
      row.classList.toggle("is-active", active);
      const btn = row.querySelector(".voice-track-play");
      if (btn) btn.setAttribute("aria-current", String(active));
    });

    if (autoPlay) {
      elements.videoPlaylistPlayer.play().catch((error) => {
        if (error?.name === "AbortError" || error?.name === "NotAllowedError") return;
        showToast(t("media.playbackFailed"), true);
      });
    }
    updateVideoTransportButtons();
  }

  function stepVideoTrack(delta) {
    const filtered = getFilteredVideoPlaylist();
    if (filtered.length === 0) return;
    const currentIndex = filtered.findIndex((item) => item.id === state.videoActiveId);
    const nextIndex = currentIndex < 0
      ? 0
      : (currentIndex + delta + filtered.length) % filtered.length;
    selectVideoTrack(filtered[nextIndex].id, true);
  }

  function renderVideoAccess() {
    const signedIn = Boolean(state.user);
    const isAdmin = signedIn && state.user.role === "admin";
    elements.videoGate.hidden = signedIn;
    elements.videoWorkspace.hidden = !signedIn;
    elements.videoUploadPanel.hidden = !isAdmin;
    elements.videoLayout.classList.toggle("is-student", !isAdmin);
    if (!signedIn) {
      elements.videoPlaylistPlayer.pause();
      elements.videoPlaylistPlayer.removeAttribute("src");
      elements.videoPlaylistList.replaceChildren();
      elements.videoFilters.replaceChildren();
      return;
    }
    elements.videoRoleNote.textContent = t(isAdmin ? "vplaylist.adminRoleNote" : "vplaylist.studentRoleNote");
    if (isAdmin && !elements.videoPlaylistDate.value) setDefaultVideoPlaylistDate();
  }

  function renderVideoPlaylist() {
    if (!state.user) {
      renderVideoAccess();
      return;
    }

    const categories = ["All", ...new Set(state.videoPlaylist.map((item) => item.category).filter(Boolean))];
    if (!categories.includes(state.mediaCategory.videos)) state.mediaCategory.videos = "All";
    elements.videoFilters.replaceChildren();
    categories.forEach((category) => {
      const button = document.createElement("button");
      button.className = "category-chip";
      button.type = "button";
      button.dataset.videoCategory = category;
      button.textContent = category === "All" ? t("category.all") : getCategoryLabel(category);
      button.setAttribute("aria-pressed", String(state.mediaCategory.videos === category));
      elements.videoFilters.append(button);
    });

    const filtered = getFilteredVideoPlaylist();
    elements.videoTrackTotal.textContent = t("vplaylist.videoCount", { count: state.videoPlaylist.length });
    elements.videoLoadStatus.textContent = state.videoLoadFailed ? t("vplaylist.loadFailed") : "";
    elements.videoPlaylistList.replaceChildren();

    const isAdmin = state.user.role === "admin";
    filtered.forEach((item, index) => {
      const row = document.createElement("li");
      row.className = `voice-track-row${item.id === state.videoActiveId ? " is-active" : ""}`;
      row.dataset.videoId = String(item.id);

      const playButton = document.createElement("button");
      playButton.className = "voice-track-play";
      playButton.type = "button";
      playButton.dataset.videoPlay = String(item.id);
      playButton.setAttribute("aria-current", String(item.id === state.videoActiveId));
      playButton.setAttribute("aria-label", t("voice.playAria", { title: getMediaText(item, "title") || item.fileName }));

      const num = document.createElement("span");
      num.className = "voice-track-num";
      num.setAttribute("aria-hidden", "true");
      num.textContent = item.id === state.videoActiveId ? "▶" : String(index + 1).padStart(2, "0");

      const info = document.createElement("span");
      info.className = "voice-track-info";
      const title = document.createElement("span");
      title.className = "voice-track-title";
      title.textContent = getMediaText(item, "title") || item.fileName;
      const sub = document.createElement("span");
      sub.className = "voice-track-sub";
      sub.textContent = [formatMediaDate(item.date), formatFileSize(item.sizeBytes)].filter(Boolean).join(" · ");
      info.append(title, sub);

      const tag = document.createElement("span");
      tag.className = "voice-track-tag";
      tag.textContent = getCategoryLabel(item.category);

      playButton.append(num, info, tag);
      row.append(playButton);

      if (isAdmin) {
        const deleteButton = document.createElement("button");
        deleteButton.className = "button button-outline voice-track-delete";
        deleteButton.type = "button";
        deleteButton.dataset.videoDelete = String(item.id);
        deleteButton.textContent = t("voice.delete");
        row.append(deleteButton);
      }

      elements.videoPlaylistList.append(row);
    });

    elements.videoEmpty.hidden = state.videoLoadFailed || filtered.length > 0;
    if (!elements.videoEmpty.hidden) {
      elements.videoEmpty.textContent = state.videoPlaylist.length === 0
        ? t("vplaylist.empty")
        : t("vplaylist.noResults");
    }

    if (filtered.length > 0) {
      const stillVisible = filtered.some((item) => item.id === state.videoActiveId);
      selectVideoTrack(stillVisible ? state.videoActiveId : filtered[0].id, false);
    } else if (state.videoPlaylist.length === 0) {
      selectVideoTrack(null, false);
    } else {
      updateVideoTransportButtons();
    }
  }

  async function loadVideoPlaylist() {
    if (!state.user) {
      state.videoPlaylist = [];
      state.videoActiveId = null;
      state.videoLoadFailed = false;
      renderVideoAccess();
      return;
    }
    state.videoLoadFailed = false;
    elements.videoLoadStatus.textContent = t("vplaylist.loading");
    try {
      const result = await api("/api/video-playlist");
      if (!result || !Array.isArray(result.videos)) {
        throw new Error("Unexpected video playlist response format.");
      }
      state.videoPlaylist = result.videos;
      renderVideoPlaylist();
    } catch (error) {
      console.error("Could not load video playlist.", error);
      state.videoPlaylist = [];
      state.videoLoadFailed = true;
      renderVideoPlaylist();
    }
  }

  async function handleVideoPlaylistUpload(event) {
    event.preventDefault();
    elements.videoPlaylistUploadError.hidden = true;
    const title = elements.videoPlaylistTitle.value.trim();
    const category = elements.videoPlaylistCategory.value.trim() || "Daily Videos";
    const date = elements.videoPlaylistDate.value;
    const description = elements.videoPlaylistDescription.value.trim();
    const selectedFile = elements.videoPlaylistFile.files[0] || null;

    if (!selectedFile) {
      elements.videoPlaylistUploadError.textContent = t("vplaylist.fileRequired");
      elements.videoPlaylistUploadError.hidden = false;
      return;
    }
    if (selectedFile.size > 150 * 1024 * 1024) {
      elements.videoPlaylistUploadError.textContent = t("vplaylist.fileTooLarge");
      elements.videoPlaylistUploadError.hidden = false;
      return;
    }

    elements.videoPlaylistUploadSubmit.disabled = true;
    elements.videoPlaylistUploadSubmit.textContent = t("vplaylist.uploading");
    try {
      const response = await fetch("/api/video-playlist", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": selectedFile.type || "application/octet-stream",
          "X-Video-Title": encodeURIComponent(title),
          "X-Video-Category": encodeURIComponent(category),
          "X-Video-Date": encodeURIComponent(date),
          "X-Video-Description": encodeURIComponent(description),
          "X-Video-Filename": encodeURIComponent(selectedFile.name)
        },
        body: selectedFile
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = data.error;
        throw new Error(message ? translations[state.language].errors[message] || message : t("error.generic"));
      }
      elements.videoPlaylistUploadForm.reset();
      elements.videoPlaylistCategory.value = "Daily Videos";
      setDefaultVideoPlaylistDate();
      elements.videoPlaylistFileHint.textContent = t("vplaylist.fileHint");
      state.mediaCategory.videos = "All";
      state.videoActiveId = data.video?.id || null;
      await loadVideoPlaylist();
      showToast(t("vplaylist.uploaded"));
    } catch (error) {
      elements.videoPlaylistUploadError.textContent = error.message;
      elements.videoPlaylistUploadError.hidden = false;
    } finally {
      elements.videoPlaylistUploadSubmit.disabled = false;
      elements.videoPlaylistUploadSubmit.textContent = t("vplaylist.uploadButton");
    }
  }

  async function deleteVideoPlaylistItem(videoId) {
    const item = state.videoPlaylist.find((entry) => entry.id === videoId);
    if (!item) return;
    const label = getMediaText(item, "title") || item.fileName;
    if (!window.confirm(t("vplaylist.deleteConfirm", { title: label }))) return;
    try {
      await api(`/api/video-playlist/${videoId}`, { method: "DELETE" });
      if (state.videoActiveId === videoId) state.videoActiveId = null;
      await loadVideoPlaylist();
      showToast(t("vplaylist.deleted"));
    } catch (error) {
      showToast(error.message, true);
    }
  }

  function renderDoubtAccess() {
    const signedIn = Boolean(state.user);
    elements.doubtGate.hidden = signedIn;
    elements.doubtWorkspace.hidden = !signedIn;
    if (!signedIn) {
      elements.doubtList.replaceChildren();
      return;
    }
    elements.doubtName.value = state.user.name;
    elements.doubtRoleNote.textContent = t(
      state.user.role === "admin" ? "doubts.adminRoleNote" : "doubts.studentRoleNote"
    );
  }

  function clearDoubtImagePreview() {
    if (state.doubtImageUrl) URL.revokeObjectURL(state.doubtImageUrl);
    state.doubtImageUrl = null;
    elements.doubtImage.value = "";
    elements.doubtImagePreviewImg.removeAttribute("src");
    elements.doubtImagePreview.hidden = true;
  }

  function formatDoubtDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const locale = state.language === "hi" ? "hi-IN" : "en-IN";
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  function appendDoubtTime(parent, value) {
    const time = document.createElement("time");
    time.dateTime = value;
    time.textContent = formatDoubtDate(value);
    parent.append(time);
  }

  function createDoubtAdminControls(doubt) {
    const controls = document.createElement("div");
    controls.className = "doubt-admin-controls";

    const replyForm = document.createElement("form");
    replyForm.className = "doubt-admin-form";
    replyForm.dataset.doubtReplyForm = "";
    replyForm.dataset.doubtId = String(doubt.id);
    const replyLabel = document.createElement("label");
    replyLabel.className = "form-field";
    const replyLabelText = document.createElement("span");
    replyLabelText.textContent = t("doubts.adminAnswer");
    const replyInput = document.createElement("textarea");
    replyInput.name = "message";
    replyInput.rows = 3;
    replyInput.minLength = 2;
    replyInput.maxLength = 5000;
    replyInput.required = true;
    replyInput.placeholder = t("doubts.answerPlaceholder");
    replyLabel.append(replyLabelText, replyInput);
    const replyError = document.createElement("p");
    replyError.className = "form-error doubt-inline-error";
    replyError.setAttribute("role", "alert");
    replyError.hidden = true;
    const replyButton = document.createElement("button");
    replyButton.className = "button button-dark";
    replyButton.type = "submit";
    replyButton.textContent = t("doubts.replyButton");
    replyForm.append(replyLabel, replyError, replyButton);
    controls.append(replyForm);

    const statusForm = document.createElement("form");
    statusForm.className = "doubt-status-form";
    statusForm.dataset.doubtStatusForm = "";
    statusForm.dataset.doubtId = String(doubt.id);
    const statusLabel = document.createElement("label");
    statusLabel.className = "form-field";
    const statusLabelText = document.createElement("span");
    statusLabelText.textContent = t("doubts.status");
    const statusSelect = document.createElement("select");
    statusSelect.name = "status";
    for (const value of ["pending", "answered"]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = t(value === "pending" ? "doubts.pending" : "doubts.answered");
      option.selected = doubt.status === value;
      statusSelect.append(option);
    }
    statusLabel.append(statusLabelText, statusSelect);
    const statusError = document.createElement("p");
    statusError.className = "form-error doubt-inline-error";
    statusError.setAttribute("role", "alert");
    statusError.hidden = true;
    const statusButton = document.createElement("button");
    statusButton.className = "button button-outline";
    statusButton.type = "submit";
    statusButton.textContent = t("doubts.updateStatus");
    statusForm.append(statusLabel, statusError, statusButton);
    controls.append(statusForm);
    return controls;
  }

  function createDoubtCard(doubt) {
    const card = document.createElement("article");
    card.className = "doubt-card";

    const heading = document.createElement("div");
    heading.className = "doubt-card-heading";
    const topic = document.createElement("h4");
    topic.textContent = doubt.topic;
    const status = document.createElement("span");
    status.className = `doubt-status-badge doubt-status-${doubt.status}`;
    status.textContent = t(doubt.status === "pending" ? "doubts.pending" : "doubts.answered");
    heading.append(topic, status);
    card.append(heading);

    const author = document.createElement("p");
    author.className = "doubt-card-meta";
    author.textContent = doubt.authorName || (doubt.isMine ? state.user.name : t("doubts.anotherStudent"));
    author.append(document.createTextNode(" · "));
    appendDoubtTime(author, doubt.createdAt);
    card.append(author);

    const preview = document.createElement("p");
    preview.className = "doubt-card-preview";
    preview.textContent = doubt.question;
    card.append(preview);

    const thread = document.createElement("details");
    thread.className = "doubt-thread";
    const summary = document.createElement("summary");
    summary.textContent = t("doubts.openThread");
    thread.append(summary);

    const threadBody = document.createElement("div");
    threadBody.className = "doubt-thread-body";
    const question = document.createElement("p");
    question.className = "doubt-question";
    question.textContent = doubt.question;
    threadBody.append(question);

    if (doubt.imageUrl) {
      const image = document.createElement("img");
      image.className = "doubt-attachment";
      image.src = doubt.imageUrl;
      image.alt = t("doubts.imageAlt");
      image.loading = "lazy";
      image.decoding = "async";
      threadBody.append(image);
    }

    const repliesHeading = document.createElement("h5");
    repliesHeading.textContent = t("doubts.replies");
    threadBody.append(repliesHeading);
    if (doubt.replies.length === 0) {
      const noReplies = document.createElement("p");
      noReplies.className = "doubt-no-replies";
      noReplies.textContent = t("doubts.noReplies");
      threadBody.append(noReplies);
    } else {
      const replies = document.createElement("ol");
      replies.className = "doubt-replies";
      for (const reply of doubt.replies) {
        const item = document.createElement("li");
        const replyMeta = document.createElement("p");
        replyMeta.className = "doubt-reply-meta";
        replyMeta.textContent = reply.isOfficial
          ? t("doubts.officialReply")
          : reply.authorName || t("doubts.anotherStudent");
        replyMeta.append(document.createTextNode(" · "));
        appendDoubtTime(replyMeta, reply.createdAt);
        const message = document.createElement("p");
        message.className = "doubt-reply-message";
        message.textContent = reply.message;
        item.append(replyMeta, message);
        replies.append(item);
      }
      threadBody.append(replies);
    }

    if (state.user.role === "admin") threadBody.append(createDoubtAdminControls(doubt));
    thread.append(threadBody);
    card.append(thread);
    return card;
  }

  function renderDoubts() {
    if (!state.user) {
      renderDoubtAccess();
      return;
    }

    const filters = [
      { value: "all", key: "doubts.filterAll" },
      { value: "pending", key: "doubts.filterPending" },
      { value: "answered", key: "doubts.filterAnswered" }
    ];
    elements.doubtFilters.replaceChildren();
    for (const filter of filters) {
      const button = document.createElement("button");
      button.className = "category-chip";
      button.type = "button";
      button.dataset.doubtFilter = filter.value;
      button.setAttribute("aria-pressed", String(state.doubtFilter === filter.value));
      button.textContent = t(filter.key);
      elements.doubtFilters.append(button);
    }

    elements.doubtLoadStatus.textContent = state.doubtLoadFailed ? t("doubts.loadFailed") : "";
    const query = state.doubtQuery.trim().toLocaleLowerCase();
    const filtered = state.doubts.filter((doubt) => {
      const matchesStatus = state.doubtFilter === "all" || doubt.status === state.doubtFilter;
      const matchesQuery = !query || [doubt.topic, doubt.question, doubt.authorName || ""]
        .some((value) => value.toLocaleLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
    elements.doubtList.replaceChildren(...filtered.map(createDoubtCard));
    elements.doubtEmpty.hidden = state.doubtLoadFailed || filtered.length > 0;
    if (!elements.doubtEmpty.hidden) {
      elements.doubtEmpty.textContent = state.doubts.length === 0 ? t("doubts.empty") : t("doubts.noResults");
    }
  }

  async function loadDoubts() {
    if (!state.user) {
      state.doubts = [];
      state.doubtLoadFailed = false;
      renderDoubts();
      return;
    }
    state.doubtLoadFailed = false;
    elements.doubtLoadStatus.textContent = t("doubts.loading");
    try {
      const result = await api("/api/doubts");
      if (!result || !Array.isArray(result.doubts)) {
        throw new Error("The doubt session response has an unexpected format.");
      }
      state.doubts = result.doubts;
      renderDoubts();
    } catch (error) {
      console.error("Could not load doubt session questions.", error);
      state.doubts = [];
      state.doubtLoadFailed = true;
      renderDoubts();
    }
  }

  function readDoubtImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        if (typeof reader.result !== "string") {
          reject(new Error("The selected image could not be read."));
          return;
        }
        resolve(reader.result);
      }, { once: true });
      reader.addEventListener("error", () => {
        reject(reader.error || new Error("The selected image could not be read."));
      }, { once: true });
      reader.readAsDataURL(file);
    });
  }

  async function submitDoubt(event) {
    event.preventDefault();
    elements.doubtFormError.hidden = true;
    const topic = elements.doubtTopic.value.trim();
    const question = elements.doubtQuestion.value.trim();
    const file = elements.doubtImage.files[0];
    if (file && (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 1024 * 1024
    )) {
      elements.doubtFormError.textContent = t("doubts.imageInvalid");
      elements.doubtFormError.hidden = false;
      return;
    }

    elements.doubtSubmit.disabled = true;
    elements.doubtSubmit.textContent = t("doubts.submitting");
    try {
      const body = { topic, question };
      if (file) body.imageDataUrl = await readDoubtImage(file);
      await api("/api/doubts", { method: "POST", body: JSON.stringify(body) });
      elements.doubtForm.reset();
      clearDoubtImagePreview();
      elements.doubtName.value = state.user.name;
      await loadDoubts();
      showToast(t("doubts.submitted"));
    } catch (error) {
      elements.doubtFormError.textContent = error.message;
      elements.doubtFormError.hidden = false;
    } finally {
      elements.doubtSubmit.disabled = false;
      elements.doubtSubmit.textContent = t("doubts.submit");
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    const isRegister = state.authMode === "register";
    const body = {
      email: elements.authEmail.value.trim(),
      password: elements.authPassword.value
    };
    if (isRegister) body.name = elements.authName.value.trim();

    elements.authSubmit.disabled = true;
    elements.authError.hidden = true;
    elements.authSubmit.querySelector("[data-i18n]").textContent = t(isRegister ? "auth.creatingAccount" : "auth.signingIn");

    try {
      const result = await api(isRegister ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        body: JSON.stringify(body)
      });
      state.user = result.user;
      await refreshMyCourses();
      await refreshCatalog();
      updateAccountUI();
      await Promise.all([loadMediaLibrary(), loadDoubts(), loadVoiceNotes(), loadVideoPlaylist(), loadAdminUsers()]);
      elements.authDialog.close();
      showToast(t("toast.welcome", {
        suffix: state.user.name ? `, ${state.user.name.split(/\s+/)[0]}` : ""
      }));

      if (state.pendingCourseId) {
        const courseId = state.pendingCourseId;
        state.pendingCourseId = null;
        if (state.paymentConfig.paymentsEnabled) await buyCourse(courseId);
        else showToast(t("toast.signedIn"));
      }
    } catch (error) {
      elements.authError.textContent = error.message;
      elements.authError.hidden = false;
    } finally {
      elements.authSubmit.disabled = false;
      elements.authSubmit.querySelector("[data-i18n]").textContent = t(isRegister ? "auth.createAccount" : "auth.signIn");
    }
  }

  function openNavigation() {
    elements.primaryNav.classList.add("is-open");
    elements.primaryNav.setAttribute("aria-hidden", "false");
    elements.menuBackdrop.hidden = false;
    elements.menuToggle.setAttribute("aria-expanded", "true");
    elements.menuToggle.setAttribute("aria-label", t("menu.close"));
    document.body.classList.add("drawer-open");
    elements.drawerClose.focus();
  }

  function closeNavigation() {
    if (!elements.primaryNav.classList.contains("is-open")) return;
    const restoreFocus = elements.primaryNav.contains(document.activeElement);
    elements.primaryNav.classList.remove("is-open");
    elements.primaryNav.setAttribute("aria-hidden", "true");
    elements.menuBackdrop.hidden = true;
    elements.menuToggle.setAttribute("aria-expanded", "false");
    elements.menuToggle.setAttribute("aria-label", t("menu.open"));
    document.body.classList.remove("drawer-open");
    if (restoreFocus) elements.menuToggle.focus();
  }

  function bindEvents() {
    elements.accountMenuToggle.addEventListener("click", () => {
      if (!elements.accountMenu) return;
      if (elements.accountMenu.open) {
        closeAccountMenu();
      } else {
        elements.accountMenu.showModal();
        elements.accountMenuToggle.setAttribute("aria-expanded", "true");
      }
    });
    elements.accountMenu.addEventListener("click", (event) => {
      if (event.target === elements.accountMenu || event.target.closest("[data-profile-jump]")) {
        closeAccountMenu();
      }
    });
    elements.accountMenu.addEventListener("close", () => {
      elements.accountMenuToggle.setAttribute("aria-expanded", "false");
    });
    elements.accountAdminLink.addEventListener("click", () => {
      closeAccountMenu();
      document.getElementById("admin-access-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    elements.changePasswordOpen.addEventListener("click", () => {
      closeAccountMenu();
      elements.changePasswordForm.reset();
      elements.changePasswordError.hidden = true;
      elements.changePasswordDialog.showModal();
      window.setTimeout(() => elements.changeCurrentPassword.focus(), 0);
    });
    elements.adminResetDialog.addEventListener("click", (event) => {
      if (event.target === elements.adminResetDialog) elements.adminResetDialog.close();
    });
    elements.changePasswordDialog.addEventListener("click", (event) => {
      if (event.target === elements.changePasswordDialog) elements.changePasswordDialog.close();
    });
    elements.adminResetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!state.adminResetTarget) return;
      elements.adminResetError.hidden = true;
      elements.adminResetSubmit.disabled = true;
      elements.adminResetSubmit.textContent = t("password.saving");
      try {
        await api(`/api/admin/users/${state.adminResetTarget.id}/password`, {
          method: "PATCH",
          body: JSON.stringify({ newPassword: elements.adminResetPassword.value })
        });
        const email = state.adminResetTarget.email;
        state.adminResetTarget = null;
        elements.adminResetForm.reset();
        elements.adminResetDialog.close();
        showToast(t("password.resetDone", { email }));
      } catch (error) {
        elements.adminResetError.textContent = error.message;
        elements.adminResetError.hidden = false;
      } finally {
        elements.adminResetSubmit.disabled = false;
        elements.adminResetSubmit.textContent = t("password.resetSave");
      }
    });
    elements.changePasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      elements.changePasswordError.hidden = true;
      elements.changePasswordSubmit.disabled = true;
      elements.changePasswordSubmit.textContent = t("password.saving");
      try {
        await api("/api/auth/change-password", {
          method: "POST",
          body: JSON.stringify({
            currentPassword: elements.changeCurrentPassword.value,
            newPassword: elements.changeNewPassword.value
          })
        });
        elements.changePasswordForm.reset();
        elements.changePasswordDialog.close();
        showToast(t("password.changed"));
      } catch (error) {
        elements.changePasswordError.textContent = error.message;
        elements.changePasswordError.hidden = false;
      } finally {
        elements.changePasswordSubmit.disabled = false;
        elements.changePasswordSubmit.textContent = t("password.changeSave");
      }
    });
    elements.doubtSignInButton.addEventListener("click", () => openAuth("login"));
    elements.pdfSignInButton.addEventListener("click", () => openAuth("login"));
    elements.adminRequireConsent.addEventListener("change", async () => {
      const nextValue = elements.adminRequireConsent.checked;
      elements.adminRequireConsent.disabled = true;
      try {
        const result = await api("/api/admin/settings/course-consent", {
          method: "PATCH",
          body: JSON.stringify({ requireCourseConsent: nextValue })
        });
        state.requireCourseConsent = Boolean(result.requireCourseConsent);
        showToast(t(state.requireCourseConsent ? "adminAccess.settingOn" : "adminAccess.settingOff"));
      } catch (error) {
        elements.adminRequireConsent.checked = !nextValue;
        showToast(error.message, true);
      } finally {
        elements.adminRequireConsent.disabled = false;
      }
    });
    elements.adminUserList.addEventListener("click", async (event) => {
      const resetButton = event.target.closest("[data-reset-user-id]");
      if (resetButton) {
        state.adminResetTarget = {
          id: Number(resetButton.dataset.resetUserId),
          email: resetButton.dataset.resetUserEmail
        };
        elements.adminResetForm.reset();
        elements.adminResetError.hidden = true;
        elements.adminResetUserLabel.textContent = t("password.resetFor", { email: state.adminResetTarget.email });
        elements.adminResetDialog.showModal();
        window.setTimeout(() => elements.adminResetPassword.focus(), 0);
        return;
      }
      const button = event.target.closest("[data-access-user-id]");
      if (!button) return;
      const userId = Number(button.dataset.accessUserId);
      const courseAccess = button.dataset.accessValue;
      button.disabled = true;
      try {
        const result = await api(`/api/admin/users/${userId}/course-access`, {
          method: "PATCH",
          body: JSON.stringify({ courseAccess })
        });
        const idx = state.adminUsers.findIndex((entry) => entry.id === userId);
        if (idx >= 0 && result.user) state.adminUsers[idx] = result.user;
        renderAdminAccessPanel();
        showToast(t("adminAccess.updated", { email: result.user?.email || "" }));
      } catch (error) {
        button.disabled = false;
        showToast(error.message, true);
      }
    });
    elements.voiceSignInButton.addEventListener("click", () => openAuth("login"));
    elements.videoSignInButton.addEventListener("click", () => openAuth("login"));
    elements.videoPlayToggle.addEventListener("click", () => {
      if (!elements.videoPlaylistPlayer.getAttribute("src")) {
        const filtered = getFilteredVideoPlaylist();
        if (filtered[0]) selectVideoTrack(filtered[0].id, true);
        return;
      }
      if (elements.videoPlaylistPlayer.paused) {
        elements.videoPlaylistPlayer.play().catch((error) => {
          if (error?.name !== "AbortError") showToast(t("media.playbackFailed"), true);
        });
      } else {
        elements.videoPlaylistPlayer.pause();
      }
    });
    elements.videoPrevButton.addEventListener("click", () => stepVideoTrack(-1));
    elements.videoNextButton.addEventListener("click", () => stepVideoTrack(1));
    elements.videoPlaylistPlayer.addEventListener("play", updateVideoTransportButtons);
    elements.videoPlaylistPlayer.addEventListener("pause", updateVideoTransportButtons);
    elements.videoPlaylistPlayer.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(elements.videoPlaylistPlayer.duration)) {
        elements.videoNowDuration.textContent = formatMediaDuration(elements.videoPlaylistPlayer.duration);
      }
    });
    elements.videoPlaylistPlayer.addEventListener("ended", () => {
      updateVideoTransportButtons();
      if (elements.videoAutoplay.checked) stepVideoTrack(1);
    });
    elements.videoSearch.addEventListener("input", () => {
      state.mediaQuery.videos = elements.videoSearch.value;
      renderVideoPlaylist();
    });
    elements.videoFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-video-category]");
      if (!button) return;
      state.mediaCategory.videos = button.dataset.videoCategory;
      renderVideoPlaylist();
    });
    elements.videoPlaylistList.addEventListener("click", (event) => {
      const deleteBtn = event.target.closest("[data-video-delete]");
      if (deleteBtn) {
        deleteVideoPlaylistItem(Number(deleteBtn.dataset.videoDelete));
        return;
      }
      const playBtn = event.target.closest("[data-video-play]");
      if (playBtn) {
        selectVideoTrack(Number(playBtn.dataset.videoPlay), true);
      }
    });
    elements.videoPlaylistFile.addEventListener("change", () => {
      const file = elements.videoPlaylistFile.files[0];
      if (!file) {
        elements.videoPlaylistFileHint.textContent = t("vplaylist.fileHint");
        return;
      }
      elements.videoPlaylistFileHint.textContent = t("voice.selectedFile", {
        name: file.name,
        size: formatFileSize(file.size)
      });
    });
    elements.videoPlaylistUploadForm.addEventListener("submit", handleVideoPlaylistUpload);
    elements.voicePlayToggle.addEventListener("click", () => {
      if (!elements.voicePlayer.getAttribute("src")) {
        const filtered = getFilteredVoiceNotes();
        if (filtered[0]) selectVoiceTrack(filtered[0].id, true);
        return;
      }
      if (elements.voicePlayer.paused) {
        elements.voicePlayer.play().catch((error) => {
          if (error?.name !== "AbortError") showToast(t("media.playbackFailed"), true);
        });
      } else {
        elements.voicePlayer.pause();
      }
    });
    elements.voicePrevButton.addEventListener("click", () => stepVoiceTrack(-1));
    elements.voiceNextButton.addEventListener("click", () => stepVoiceTrack(1));
    elements.voicePlayer.addEventListener("play", updateVoiceTransportButtons);
    elements.voicePlayer.addEventListener("pause", updateVoiceTransportButtons);
    elements.voicePlayer.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(elements.voicePlayer.duration)) {
        elements.voiceNowDuration.textContent = formatMediaDuration(elements.voicePlayer.duration);
      }
    });
    elements.voicePlayer.addEventListener("ended", () => {
      updateVoiceTransportButtons();
      if (elements.voiceAutoplay.checked) stepVoiceTrack(1);
    });
    elements.audioSearch.addEventListener("input", () => {
      state.mediaQuery.audio = elements.audioSearch.value;
      renderVoicePlaylist();
    });
    elements.audioFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-voice-category]");
      if (!button) return;
      state.mediaCategory.audio = button.dataset.voiceCategory;
      renderVoicePlaylist();
    });
    elements.voicePlaylistList.addEventListener("click", (event) => {
      const deleteBtn = event.target.closest("[data-voice-delete]");
      if (deleteBtn) {
        deleteVoiceNote(Number(deleteBtn.dataset.voiceDelete));
        return;
      }
      const playBtn = event.target.closest("[data-voice-play]");
      if (playBtn) {
        selectVoiceTrack(Number(playBtn.dataset.voicePlay), true);
      }
    });
    elements.voiceRecordButton.addEventListener("click", toggleVoiceRecording);
    elements.voiceFile.addEventListener("change", () => {
      const file = elements.voiceFile.files[0];
      if (!file) {
        elements.voiceFileHint.textContent = t("voice.fileHint");
        return;
      }
      clearVoiceRecording();
      elements.voiceFileHint.textContent = t("voice.selectedFile", {
        name: file.name,
        size: formatFileSize(file.size)
      });
    });
    elements.voiceUploadForm.addEventListener("submit", handleVoiceUpload);
    elements.enquiryForm.addEventListener("submit", prepareEnquiry);
    [elements.enquiryName, elements.enquiryContact, elements.enquiryMessage].forEach((field) => {
      field.addEventListener("input", () => {
        field.removeAttribute("aria-invalid");
        elements.enquiryError.hidden = true;
        elements.enquiryError.textContent = "";
        elements.enquiryDraftLink.hidden = true;
        elements.enquiryDraftLink.removeAttribute("href");
      });
    });
    elements.doubtImage.addEventListener("change", () => {
      elements.doubtFormError.hidden = true;
      const file = elements.doubtImage.files[0];
      if (!file) {
        clearDoubtImagePreview();
        return;
      }
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 1024 * 1024) {
        clearDoubtImagePreview();
        elements.doubtFormError.textContent = t("doubts.imageInvalid");
        elements.doubtFormError.hidden = false;
        return;
      }
      if (state.doubtImageUrl) URL.revokeObjectURL(state.doubtImageUrl);
      state.doubtImageUrl = URL.createObjectURL(file);
      elements.doubtImagePreviewImg.src = state.doubtImageUrl;
      elements.doubtImagePreview.hidden = false;
    });
    elements.doubtImageClear.addEventListener("click", clearDoubtImagePreview);
    elements.doubtForm.addEventListener("submit", submitDoubt);
    elements.doubtSearch.addEventListener("input", () => {
      state.doubtQuery = elements.doubtSearch.value;
      renderDoubts();
    });
    elements.doubtFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-doubt-filter]");
      if (!button) return;
      state.doubtFilter = button.dataset.doubtFilter;
      renderDoubts();
    });
    elements.doubtList.addEventListener("submit", async (event) => {
      const form = event.target.closest("[data-doubt-reply-form], [data-doubt-status-form]");
      if (!form) return;
      event.preventDefault();
      const isReply = form.hasAttribute("data-doubt-reply-form");
      const doubtId = form.dataset.doubtId;
      const button = form.querySelector('button[type="submit"]');
      const error = form.querySelector(".doubt-inline-error");
      button.disabled = true;
      error.hidden = true;
      try {
        if (isReply) {
          const message = form.elements.message.value.trim();
          await api(`/api/doubts/${doubtId}/replies`, {
            method: "POST",
            body: JSON.stringify({ message })
          });
          showToast(t("doubts.replySaved"));
        } else {
          await api(`/api/doubts/${doubtId}`, {
            method: "PATCH",
            body: JSON.stringify({ status: form.elements.status.value })
          });
          showToast(t("doubts.statusUpdated"));
        }
        await loadDoubts();
      } catch (requestError) {
        error.textContent = requestError.message;
        error.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
    elements.courseSearch.addEventListener("input", (event) => {
      state.query = event.target.value;
      if (state.query.trim() && state.activeCategory !== "All") {
        state.activeCategory = "All";
        renderCategories();
      }
      renderCourses();
      renderHeaderSearchResults(state.query);
    });
    elements.courseSearch.addEventListener("focus", () => {
      if (elements.courseSearch.value.trim()) renderHeaderSearchResults(elements.courseSearch.value);
    });
    elements.courseSearch.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        hideHeaderSearchResults();
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const matches = getMatchingHeaderCourses(elements.courseSearch.value);
        if (matches.length === 1) {
          focusCourseInGrid(matches[0].id);
        } else {
          hideHeaderSearchResults();
          renderCourses();
          document.getElementById("courses").scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
    elements.headerSearchResults.addEventListener("click", (event) => {
      const button = event.target.closest("[data-search-course-id]");
      if (!button) return;
      focusCourseInGrid(button.dataset.searchCourseId);
    });
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".header-search-wrap")) hideHeaderSearchResults();
    });
    Object.entries(mediaSections).forEach(([type, section]) => {
      section.search.addEventListener("input", (event) => {
        state.mediaQuery[type] = event.target.value;
        renderMediaSection(type);
      });
      section.filters.addEventListener("click", (event) => {
        const button = event.target.closest("[data-media-category]");
        if (!button) return;
        state.mediaCategory[type] = button.dataset.mediaCategory;
        renderMediaSection(type);
      });
    });
    elements.courseGrid.addEventListener("click", (event) => {
      const button = event.target.closest("[data-course-action]");
      if (!button) return;
      if (button.dataset.courseAction === "learn") openCourse(button.dataset.courseId);
      if (button.dataset.courseAction === "buy") buyCourse(button.dataset.courseId);
    });
    elements.learningGrid.addEventListener("click", (event) => {
      const button = event.target.closest('[data-course-action="learn"]');
      if (button) openCourse(button.dataset.courseId);
    });
    document.addEventListener("click", (event) => {
      const target = event.target.closest("button, a");
      if (!target) return;
      if (target.dataset.configLink && target.getAttribute("aria-disabled") === "true") {
        event.preventDefault();
        showToast(t("toast.linkUnavailable"));
        return;
      }
      if (target.dataset.mediaPreview) {
        openPdfPreview(target.dataset.mediaId);
        return;
      }
      if (target.hasAttribute("data-content-manager-open")) {
        openContentManager();
        return;
      }
      if (target.dataset.browseFeature) {
        const feature = translations[state.language].featureNames[target.dataset.browseFeature];
        if (!feature) throw new Error(`Missing browse feature translation: ${target.dataset.browseFeature}`);
        showToast(t("toast.comingSoon", { feature }));
        return;
      }
      if (target.dataset.courseCategory) {
        applyCourseFilter(target.dataset.courseCategory, "");
        return;
      }
      if (target.dataset.courseQuery) {
        applyCourseFilter("Government Exams", target.dataset.courseQuery);
        return;
      }
      if (target.dataset.demoId) {
        openDemo(target.dataset.demoId);
        return;
      }
      if (target.id === "language-toggle") {
        setLanguage(state.language === "hi" ? "en" : "hi");
        return;
      }
      if (target.id === "theme-toggle") {
        setTheme(state.theme === "light" ? "dark" : "light");
        return;
      }
      if (target.hasAttribute("data-tour-open")) openTour();
    });
    elements.authForm.addEventListener("submit", handleAuthSubmit);
    elements.authSwitchButton.addEventListener("click", () => setAuthMode(state.authMode === "login" ? "register" : "login"));
    elements.signInButton.addEventListener("click", () => openAuth("login"));
    elements.getStartedButton.addEventListener("click", () => openAuth("register"));
    document.getElementById("close-auth").addEventListener("click", () => elements.authDialog.close());
    elements.authDialog.addEventListener("click", (event) => {
      if (event.target === elements.authDialog) elements.authDialog.close();
    });
    document.querySelectorAll("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => document.getElementById(button.dataset.closeDialog).close());
    });
    elements.demoDialog.addEventListener("click", (event) => {
      if (event.target === elements.demoDialog) elements.demoDialog.close();
    });
    elements.demoDialog.addEventListener("close", () => elements.demoVideoFrame.replaceChildren());
    elements.pdfPreviewDialog.addEventListener("click", (event) => {
      if (event.target === elements.pdfPreviewDialog) elements.pdfPreviewDialog.close();
    });
    elements.pdfPreviewDialog.addEventListener("close", () => {
      elements.pdfPreviewFrame.src = "about:blank";
    });
    elements.contentManagerDialog.addEventListener("click", (event) => {
      if (event.target === elements.contentManagerDialog) elements.contentManagerDialog.close();
    });
    document.querySelectorAll(".content-manager-form").forEach((form) => {
      form.addEventListener("submit", handleContentUpload);
    });
    elements.contentManagerExport.addEventListener("click", exportUpdatedMediaLibrary);
    elements.tourDialog.addEventListener("click", (event) => {
      if (event.target === elements.tourDialog) elements.tourDialog.close();
    });
    elements.tourDialog.addEventListener("close", stopTourTimer);
    elements.tourToggle.addEventListener("click", toggleTour);
    document.getElementById("tour-next").addEventListener("click", advanceTour);
    document.getElementById("tour-replay").addEventListener("click", startTour);
    elements.signOutButton.addEventListener("click", async () => {
      try {
        await api("/api/auth/logout", { method: "POST" });
        state.user = null;
        state.myCourses = [];
        state.doubts = [];
        state.doubtLoadFailed = false;
        state.voiceNotes = [];
        state.voiceActiveId = null;
        state.voiceLoadFailed = false;
        state.videoPlaylist = [];
        state.videoActiveId = null;
        state.videoLoadFailed = false;
        state.mediaLibrary = null;
        state.adminUsers = [];
        state.adminAccessLoadFailed = false;
        clearDoubtImagePreview();
        clearVoiceRecording();
        updateAccountUI();
        renderMyCourses();
        showToast(t("toast.signedOut"));
      } catch (error) {
        showToast(error.message, true);
      }
    });
    document.querySelectorAll('[data-action="my-learning"]').forEach((button) => button.addEventListener("click", showLearning));
    document.getElementById("back-to-learning").addEventListener("click", () => closePlayer(true));
    elements.completeLessonButton.addEventListener("click", completeActiveLesson);
    elements.menuToggle.addEventListener("click", openNavigation);
    elements.drawerClose.addEventListener("click", closeNavigation);
    elements.menuBackdrop.addEventListener("click", closeNavigation);
    elements.primaryNav.addEventListener("click", (event) => {
      const target = event.target.closest("a, button");
      if (!target) return;
      if (target.dataset.sidebarFeature) {
        const feature = translations[state.language].featureNames[target.dataset.sidebarFeature];
        if (!feature) throw new Error(`Missing sidebar feature translation: ${target.dataset.sidebarFeature}`);
        showToast(t("toast.comingSoon", { feature }));
      }
      closeNavigation();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && elements.primaryNav.classList.contains("is-open")) {
        closeNavigation();
        return;
      }
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
        event.preventDefault();
        elements.courseSearch.focus();
        document.getElementById("courses").scrollIntoView({ behavior: "smooth" });
      }
    });
  }

  async function init() {
    document.getElementById("current-year").textContent = String(new Date().getFullYear());
    setDefaultVideoDate();
    setDefaultVoiceDate();
    setDefaultVideoPlaylistDate();
    const savedLanguage = readPreference("pcstudio-language", "hi");
    const savedTheme = readPreference("pcstudio-theme", "light");
    state.language = Object.prototype.hasOwnProperty.call(translations, savedLanguage) ? savedLanguage : "hi";
    state.theme = ["light", "dark"].includes(savedTheme) ? savedTheme : "light";
    applyStaticTranslations();
    applyTheme();
    applyBrandConfig();
    bindEvents();
    setupReveal();
    try {
      const [catalog, categoryResult, config, me, demos] = await Promise.all([
        api("/api/courses"),
        api("/api/categories"),
        api("/api/config"),
        api("/api/me"),
        api("/api/demo-classes")
      ]);
      state.allCourses = catalog.courses;
      state.courses = catalog.courses;
      state.categories = categoryResult.categories;
      state.paymentConfig = config;
      state.user = me.user;
      state.myCourses = me.courses;
      state.demoClasses = demos.demoClasses;
      renderCategories();
      renderCourses();
      renderDemoClasses();
      renderMyCourses();
      updateAccountUI();
      if (state.user) {
        await Promise.all([loadMediaLibrary(), loadDoubts(), loadVoiceNotes(), loadVideoPlaylist(), loadAdminUsers()]);
      } else {
        renderPdfAccess();
      }
    } catch (error) {
      elements.courseGrid.replaceChildren();
      showToast(t("toast.loadFailed", { error: error.message }), true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
