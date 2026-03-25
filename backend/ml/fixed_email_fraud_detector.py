import sys
import pandas as pd
import numpy as np
import re
import os
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
import warnings
from datetime import datetime
warnings.filterwarnings('ignore')

class EmailFraudDetector:
    def __init__(self):
        self.vectorizer = TfidfVectorizer(max_features=1000, stop_words='english')
        self.model = LogisticRegression(random_state=42, max_iter=1000)
        self.is_trained = False
        self.df = None

    def load_data(self, filepath):
        try:
            if filepath and os.path.exists(filepath):
                self.df = pd.read_csv(filepath)
                print(f"Dataset loaded with {len(self.df)} emails")
                self.df = self.df.head(200)
                print(f"Limited to 200 samples. Total: {len(self.df)} emails")
            else:
                print("No dataset file, using sample data")
                self.create_sample_data()
            return True
        except Exception as e:
            print(f"Error loading dataset: {e}")
            self.create_sample_data()
            return True

    def create_sample_data(self):
        sample_emails = [
            "Congratulations! You've won a $1000 gift card. Click here to claim your prize now!",
            "Your account has been compromised. Please verify your identity by providing your login details.",
            "Hi John, just checking in about our meeting tomorrow at 10 AM. Please confirm if that works for you.",
            "URGENT: Your bank account has been suspended. Please update your information immediately to avoid closure.",
            "Hi mom, can you send me the recipe for your famous chocolate cake? Thanks!",
            "You've been selected for a limited-time offer! Get a free iPhone just by completing our survey.",
            "Meeting reminder: Project review today at 3 PM in conference room B.",
            "Your package delivery failed. Please confirm your shipping address to reschedule delivery.",
            "Hi team, don't forget about the company picnic this Saturday. Looking forward to seeing everyone there!",
            "Your Netflix account has been put on hold. Please update your payment information to continue service.",
            "FREE offer! Claim your $500 Walmart gift card today only! Click now!",
            "Important: Your Amazon account has been locked. Verify your information to restore access.",
            "Hi David, could you please send me the quarterly reports when you get a chance?",
            "Warning: Your social security number has been compromised. Contact us immediately.",
            "You have inherited $1,000,000 from a distant relative. Provide your bank details to claim.",
            "Reminder: Dentist appointment tomorrow at 3 PM. Please arrive 10 minutes early.",
            "Your PayPal account has unusual activity. Confirm your identity to secure your account.",
            "Hi Sarah, looking forward to our lunch meeting next Tuesday at 12:30.",
            "You've been pre-approved for a $50,000 loan with 0% interest. Apply now!",
            "Your Microsoft Windows license is about to expire. Renew now to avoid disruption."
        ]

        sample_labels = [1, 1, 0, 1, 0, 1, 0, 1, 0, 1,
                         1, 1, 0, 1, 1, 0, 1, 0, 1, 1]

        self.df = pd.DataFrame({
            'text': sample_emails,
            'label': sample_labels
        })

        print("Sample dataset (20 emails) created for fast training.")

    def preprocess_text(self, text):
        if pd.isna(text):
            return ""
        text = str(text).lower()
        text = re.sub(r'http\S+', ' URL ', text)
        text = re.sub(r'www\.\S+', ' URL ', text)
        text = re.sub(r'\$\d+', ' MONEY ', text)
        text = re.sub(r'\d+%', ' PERCENT ', text)
        text = re.sub(r'[^a-zA-Z\s]', ' ', text)
        text = re.sub(r'\s+', ' ', text).strip()
        return text

    def prepare_data(self):
        if self.df is None:
            return False
        self.df['cleaned_text'] = self.df['text'].apply(self.preprocess_text)
        X = self.df['cleaned_text']
        y = self.df['label']
        self.X_train, self.X_test, self.y_train, self.y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        return True

    def train_model(self):
        if not self.prepare_data():
            return 0, 0
        print("Starting training...")
        self.X_train_tfidf = self.vectorizer.fit_transform(self.X_train)
        self.X_test_tfidf = self.vectorizer.transform(self.X_test)
        print("Training model...")
        self.model.fit(self.X_train_tfidf, self.y_train)
        train_preds = self.model.predict(self.X_train_tfidf)
        test_preds = self.model.predict(self.X_test_tfidf)
        train_acc = accuracy_score(self.y_train, train_preds)
        test_acc = accuracy_score(self.y_test, test_preds)
        print(f"Training Accuracy: {train_acc:.4f}")
        print(f"Testing Accuracy: {test_acc:.4f}")
        self.is_trained = True
        return train_acc, test_acc

    def predict_email(self, email_text):
        if self.df is None:
            self.load_data(None)  # Load sample data
        if not self.is_trained:
            self.train_model()  # Train if not trained
        cleaned_text = self.preprocess_text(email_text)
        email_tfidf = self.vectorizer.transform([cleaned_text])
        prediction = self.model.predict(email_tfidf)
        probability = self.model.predict_proba(email_tfidf)
        result = "Fraudulent" if prediction[0] == 1 else "Legitimate"
        confidence = probability[0][prediction[0]]
        print(f"Prediction: {result} (Confidence: {confidence:.4f})")
        return result, confidence

    def run_command(self, args):
        detector = EmailFraudDetector()
        if len(args) == 0:
            print("Usage: load [filepath] | train | predict [email_text]")
            return
        if args[0] == 'load':
            detector.load_data(args[1] if len(args) > 1 else None)
            print('Dataset ready')
        elif args[0] == 'train':
            train_acc, test_acc = detector.train_model()
            print(f'Trained! Train Acc: {train_acc:.4f}, Test Acc: {test_acc:.4f}')
        elif args[0] == 'predict':
            email_text = ' '.join(args[1:])
            result, confidence = detector.predict_email(email_text)
            print(f"Prediction: {result} (Confidence: {confidence:.4f})")

if __name__ == "__main__":
    detector = EmailFraudDetector()
    detector.run_command(sys.argv[1:])
