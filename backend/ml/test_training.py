import sys
import os

# Add the current directory to the path so we can import
sys.path.insert(0, os.path.dirname(__file__))

from email_fraud_detector import EmailFraudDetector

def test_training():
    print("Testing email fraud detector...")
    detector = EmailFraudDetector()
    
    # Test with sample data
    print("Loading sample data...")
    detector.load_data(None)
    
    print("Preparing data...")
    if detector.prepare_data():
        print("Training model...")
        train_acc, test_acc = detector.train_model()
        print(f"Training successful! Train accuracy: {train_acc}, Test accuracy: {test_acc}")
        
        # Test prediction
        test_email = "Congratulations! You've won a free iPhone!"
        result, confidence = detector.predict_email(test_email)
        print(f"Test prediction: {result} with confidence {confidence}")
    else:
        print("Data preparation failed!")

if __name__ == "__main__":
    test_training()