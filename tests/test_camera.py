import unittest

from backend.hardware.camera import MotionCamera
from backend.hardware.object_detector import is_hand_raised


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


if __name__ == "__main__":
    unittest.main()
