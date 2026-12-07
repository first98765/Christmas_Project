import unittest
from unittest.mock import Mock

from backend.hardware.camera import MotionCamera
from backend.hardware.object_detector import OpenCvObjectDetector, is_hand_raised


class Frame:
    shape = (240, 320, 3)


class MotionCameraTests(unittest.TestCase):
    def test_mock_camera_reports_mock_without_opening_device(self):
        camera = MotionCamera(None, mode="mock")
        camera.start()
        self.assertEqual(camera.status, "mock")

    def test_device_index_accepts_video_device_and_numeric_index(self):
        self.assertEqual(MotionCamera.device_index("/dev/video9"), 9)
        self.assertEqual(MotionCamera.device_index("3"), 3)

    def test_device_index_rejects_non_video_path(self):
        with self.assertRaises(ValueError):
            MotionCamera.device_index("/dev/sda")

    def test_hand_must_be_above_detected_face(self):
        face = (50, 80, 40, 50)
        self.assertTrue(is_hand_raised(face, [(60, 25, 20, 45)]))
        self.assertFalse(is_hand_raised(face, [(60, 75, 20, 30)]))
        self.assertFalse(is_hand_raised(None, [(60, 25, 20, 45)]))

    def test_detector_skips_palm_inference_and_rescales_face_coordinates(self):
        frame = Frame()
        detector = OpenCvObjectDetector.__new__(OpenCvObjectDetector)
        detector.cv2 = Mock(INTER_AREA=3)
        detector.cv2.resize.return_value = frame
        detector._enhance_lighting = Mock(return_value=frame)
        detector.face_detector = Mock()
        detector.face_detector.detect.return_value = (
            None,
            [[10, 20, 30, 40]],
        )
        detector._detect_palms = Mock(return_value=[(1, 2, 3, 4)])

        face, hands = detector.detect(frame, detect_hands=False)

        self.assertEqual(face, (12.5, 25.0, 37.5, 50.0))
        self.assertEqual(hands, [])
        detector._detect_palms.assert_not_called()
        detector.face_detector.detect.assert_called_once_with(frame)

    def test_detector_skips_palm_inference_without_a_face(self):
        frame = Frame()
        detector = OpenCvObjectDetector.__new__(OpenCvObjectDetector)
        detector.cv2 = Mock(INTER_AREA=3)
        detector.cv2.resize.return_value = frame
        detector._enhance_lighting = Mock(return_value=frame)
        detector.face_detector = Mock()
        detector.face_detector.detect.return_value = (None, None)
        detector._detect_palms = Mock(return_value=[])

        face, hands = detector.detect(frame, detect_hands=True)

        self.assertIsNone(face)
        self.assertEqual(hands, [])
        detector._detect_palms.assert_not_called()


if __name__ == "__main__":
    unittest.main()
