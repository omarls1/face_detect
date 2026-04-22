Place face-api.js model files in this folder.

Required models for this demo:
1) TinyFaceDetector
2) FaceLandmark68Net
3) FaceRecognitionNet

Fast method:
- Download the "weights" folder from the official face-api.js repository:
  https://github.com/justadudewhohacks/face-api.js/tree/master/weights
- Copy these files into this /models folder:
  - tiny_face_detector_model-weights_manifest.json
  - tiny_face_detector_model-shard1
  - face_landmark_68_model-weights_manifest.json
  - face_landmark_68_model-shard1
  - face_recognition_model-weights_manifest.json
  - face_recognition_model-shard1
  - face_recognition_model-shard2

Important:
- Keep filenames exactly the same.
- Keep them directly inside /models (not in subfolders).
