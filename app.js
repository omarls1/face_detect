const MODELS_URL = "./models";
const STORAGE_KEY = "faceAuthUsers";
const MATCH_THRESHOLD = 0.6;

const showRegisterBtn = document.getElementById("showRegisterBtn");
const showLoginBtn = document.getElementById("showLoginBtn");

const registerSection = document.getElementById("registerSection");
const loginSection = document.getElementById("loginSection");

const nameInput = document.getElementById("nameInput");
const emailInput = document.getElementById("emailInput");

const registerVideo = document.getElementById("registerVideo");
const loginVideo = document.getElementById("loginVideo");
const registerCameraFrame = document.getElementById("registerCameraFrame");
const loginCameraFrame = document.getElementById("loginCameraFrame");

const startRegisterCameraBtn = document.getElementById("startRegisterCameraBtn");
const registerBtn = document.getElementById("registerBtn");

const startLoginCameraBtn = document.getElementById("startLoginCameraBtn");
const loginBtn = document.getElementById("loginBtn");

const registerStatus = document.getElementById("registerStatus");
const loginStatus = document.getElementById("loginStatus");

let registerStream = null;
let loginStream = null;
let modelsLoaded = false;

function setStatus(element, message, type = "") {
  element.textContent = message;
  element.classList.remove("success", "error", "loading");
  if (type) {
    element.classList.add(type);
  }
}

function setLoadingStatus(element, message) {
  element.classList.remove("success", "error");
  element.classList.add("loading");
  element.innerHTML = `<span class="spinner" aria-hidden="true"></span>${message}`;
}

function setActiveTab(mode) {
  const isRegister = mode === "register";

  registerSection.classList.toggle("active", isRegister);
  loginSection.classList.toggle("active", !isRegister);

  showRegisterBtn.classList.toggle("active", isRegister);
  showLoginBtn.classList.toggle("active", !isRegister);
}

function readUsers() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  try {
    const users = JSON.parse(raw);
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

async function loadModels() {
  if (modelsLoaded) return;

  setStatus(registerStatus, "Chargement des modeles de reconnaissance faciale...");
  setStatus(loginStatus, "Chargement des modeles de reconnaissance faciale...");

  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
  ]);

  modelsLoaded = true;
  setStatus(registerStatus, "Modeles charges. Vous pouvez vous inscrire.");
  setStatus(loginStatus, "Modeles charges. Vous pouvez vous connecter.");
}

function getCameraErrorMessage(error) {
  if (!error || !error.name) return "Impossible de demarrer la camera.";

  switch (error.name) {
    case "NotAllowedError":
      return "Acces a la camera refuse. Autorisez la permission camera.";
    case "NotFoundError":
      return "Aucune camera detectee sur cet appareil.";
    case "NotReadableError":
      return "La camera est deja utilisee par une autre application.";
    case "SecurityError":
      return "La camera demande un contexte securise. Utilisez https ou localhost si necessaire.";
    default:
      return `Erreur camera: ${error.name}`;
  }
}

function stopStream(stream) {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

async function startCamera(videoElement, mode) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user" },
    audio: false,
  });

  videoElement.srcObject = stream;
  await videoElement.play();

  if (mode === "register") {
    stopStream(registerStream);
    registerStream = stream;
    registerCameraFrame.classList.add("active");
  } else {
    stopStream(loginStream);
    loginStream = stream;
    loginCameraFrame.classList.add("active");
  }
}

async function detectFaceDescriptor(videoElement) {
  const detection = await faceapi
    .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions())
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) {
    throw new Error("Aucun visage detecte. Centrez votre visage et reessayez.");
  }

  return detection.descriptor;
}

async function handleRegister() {
  const name = nameInput.value.trim();
  const email = emailInput.value.trim().toLowerCase();

  if (!name || !email) {
    setStatus(registerStatus, "Veuillez remplir le nom et l'e-mail.", "error");
    return;
  }

  if (!registerVideo.srcObject) {
    setStatus(registerStatus, "Demarrez la camera avant l'inscription.", "error");
    return;
  }

  registerBtn.disabled = true;

  try {
    setLoadingStatus(registerStatus, "Analyse du visage pour l'inscription...");
    const descriptor = await detectFaceDescriptor(registerVideo);

    const users = readUsers();
    const exists = users.some((user) => user.email === email);
    if (exists) {
      setStatus(registerStatus, "Cet e-mail est deja inscrit.", "error");
      return;
    }

    users.push({
      name,
      email,
      descriptor: Array.from(descriptor),
      createdAt: new Date().toISOString(),
    });

    saveUsers(users);
    setStatus(registerStatus, `Inscription reussie. Bienvenue, ${name} !`, "success");
    nameInput.value = "";
    emailInput.value = "";
  } catch (error) {
    setStatus(registerStatus, error.message || "Echec de l'inscription.", "error");
  } finally {
    registerBtn.disabled = false;
  }
}

async function handleLogin() {
  const users = readUsers();

  if (users.length === 0) {
    setStatus(loginStatus, "Aucun utilisateur inscrit pour le moment.", "error");
    return;
  }

  if (!loginVideo.srcObject) {
    setStatus(loginStatus, "Demarrez la camera avant la connexion.", "error");
    return;
  }

  loginBtn.disabled = true;

  try {
    setLoadingStatus(loginStatus, "Analyse du visage pour la connexion...");
    const liveDescriptor = await detectFaceDescriptor(loginVideo);

    const labeledDescriptors = users.map((user) =>
      new faceapi.LabeledFaceDescriptors(user.email, [new Float32Array(user.descriptor)])
    );

    const faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, MATCH_THRESHOLD);
    const result = faceMatcher.findBestMatch(liveDescriptor);

    if (result.label === "unknown") {
      setStatus(loginStatus, "Visage non reconnu. Connexion refusee.", "error");
      return;
    }

    const matchedUser = users.find((user) => user.email === result.label);
    if (!matchedUser) {
      setStatus(loginStatus, "Utilisateur correspondant introuvable dans les donnees locales.", "error");
      return;
    }

    setStatus(loginStatus, `Bon retour, ${matchedUser.name} !`, "success");
  } catch (error) {
    setStatus(loginStatus, error.message || "Echec de la connexion.", "error");
  } finally {
    loginBtn.disabled = false;
  }
}

showRegisterBtn.addEventListener("click", () => setActiveTab("register"));
showLoginBtn.addEventListener("click", () => setActiveTab("login"));

startRegisterCameraBtn.addEventListener("click", async () => {
  try {
    await loadModels();
    await startCamera(registerVideo, "register");
    setStatus(registerStatus, "Camera demarree. Regardez la camera puis inscrivez-vous.");
  } catch (error) {
    registerCameraFrame.classList.remove("active");
    setStatus(registerStatus, getCameraErrorMessage(error), "error");
  }
});

startLoginCameraBtn.addEventListener("click", async () => {
  try {
    await loadModels();
    await startCamera(loginVideo, "login");
    setStatus(loginStatus, "Camera demarree. Regardez la camera puis connectez-vous.");
  } catch (error) {
    loginCameraFrame.classList.remove("active");
    setStatus(loginStatus, getCameraErrorMessage(error), "error");
  }
});

registerBtn.addEventListener("click", handleRegister);
loginBtn.addEventListener("click", handleLogin);

window.addEventListener("beforeunload", () => {
  stopStream(registerStream);
  stopStream(loginStream);
});

(async function init() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus(registerStatus, "Ce navigateur ne prend pas en charge l'acces a la webcam.", "error");
    setStatus(loginStatus, "Ce navigateur ne prend pas en charge l'acces a la webcam.", "error");
    return;
  }

  try {
    await loadModels();
  } catch {
    setStatus(
      registerStatus,
      "Echec du chargement des modeles depuis /models. Suivez models/README.txt.",
      "error"
    );
    setStatus(
      loginStatus,
      "Echec du chargement des modeles depuis /models. Suivez models/README.txt.",
      "error"
    );
  }
})();
