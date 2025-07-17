
import argparse
import pandas as pd
import numpy as np
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, classification_report
import matplotlib.pyplot as plt
import seaborn as sns
from posture_model import PostureModel
import requests
from PIL import Image
from io import BytesIO

def load_test_data(csv_path):
    """Load test data from CSV"""
    df = pd.read_csv(csv_path)
    
    images = []
    labels = []
    failed_urls = []
    
    print(f"Loading {len(df)} test samples...")
    
    for i, row in df.iterrows():
        if i % 50 == 0:
            print(f"Processing image {i+1}/{len(df)}")
        
        try:
            # Download image
            response = requests.get(row['file_url'], timeout=10)
            response.raise_for_status()
            img = Image.open(BytesIO(response.content)).convert('RGB')
            img_array = np.array(img)
            
            # Get label
            label = None
            for col in ['overall_posture', 'overall posture', 'posture_score']:
                if col in row and pd.notna(row[col]):
                    label = int(float(row[col]))
                    break
            
            if label is not None:
                images.append(img_array)
                labels.append(label)
            
        except Exception as e:
            failed_urls.append(row['file_url'])
            print(f"Failed to load {row['file_url']}: {e}")
    
    print(f"Successfully loaded {len(images)} images")
    print(f"Failed to load {len(failed_urls)} images")
    
    return images, labels, failed_urls

def evaluate_model(model, images, true_labels):
    """Evaluate model performance"""
    predictions = []
    probabilities = []
    
    print("Making predictions...")
    for i, img in enumerate(images):
        if i % 50 == 0:
            print(f"Predicting {i+1}/{len(images)}")
        
        result = model.predict(img)
        predictions.append(result['binary_prediction'])
        probabilities.append(result['probability'])
    
    predictions = np.array(predictions)
    probabilities = np.array(probabilities)
    true_labels = np.array(true_labels)
    
    # Calculate metrics
    accuracy = accuracy_score(true_labels, predictions)
    precision = precision_score(true_labels, predictions)
    recall = recall_score(true_labels, predictions)
    f1 = f1_score(true_labels, predictions)
    
    # Confusion matrix
    cm = confusion_matrix(true_labels, predictions)
    
    return {
        'accuracy': accuracy,
        'precision': precision,
        'recall': recall,
        'f1_score': f1,
        'confusion_matrix': cm,
        'predictions': predictions,
        'probabilities': probabilities,
        'true_labels': true_labels
    }

def plot_results(results):
    """Plot evaluation results"""
    fig, ((ax1, ax2), (ax3, ax4)) = plt.subplots(2, 2, figsize=(12, 10))
    
    # Confusion Matrix
    sns.heatmap(results['confusion_matrix'], annot=True, fmt='d', 
                xticklabels=['Bad Posture', 'Good Posture'],
                yticklabels=['Bad Posture', 'Good Posture'],
                ax=ax1)
    ax1.set_title('Confusion Matrix')
    ax1.set_xlabel('Predicted')
    ax1.set_ylabel('Actual')
    
    # Metrics Bar Chart
    metrics = ['Accuracy', 'Precision', 'Recall', 'F1-Score']
    values = [results['accuracy'], results['precision'], results['recall'], results['f1_score']]
    
    bars = ax2.bar(metrics, values, color=['blue', 'green', 'orange', 'red'])
    ax2.set_title('Performance Metrics')
    ax2.set_ylabel('Score')
    ax2.set_ylim(0, 1)
    
    # Add value labels on bars
    for bar, value in zip(bars, values):
        height = bar.get_height()
        ax2.text(bar.get_x() + bar.get_width()/2., height + 0.01,
                f'{value:.3f}', ha='center', va='bottom')
    
    # Probability Distribution
    good_probs = results['probabilities'][results['true_labels'] == 1]
    bad_probs = results['probabilities'][results['true_labels'] == 0]
    
    ax3.hist(bad_probs, bins=20, alpha=0.7, label='Bad Posture', color='red')
    ax3.hist(good_probs, bins=20, alpha=0.7, label='Good Posture', color='green')
    ax3.set_title('Probability Distribution')
    ax3.set_xlabel('Predicted Probability')
    ax3.set_ylabel('Frequency')
    ax3.legend()
    
    # Prediction vs Truth Scatter
    ax4.scatter(results['true_labels'], results['probabilities'], alpha=0.6)
    ax4.set_xlabel('True Label')
    ax4.set_ylabel('Predicted Probability')
    ax4.set_title('Predictions vs Truth')
    ax4.axhline(y=0.5, color='r', linestyle='--', label='Decision Threshold')
    ax4.legend()
    
    plt.tight_layout()
    plt.savefig('model_evaluation.png', dpi=300, bbox_inches='tight')
    plt.show()

def print_detailed_report(results):
    """Print detailed classification report"""
    print("\n" + "="*60)
    print("DETAILED MODEL EVALUATION REPORT")
    print("="*60)
    
    print(f"\n📊 OVERALL METRICS:")
    print(f"Accuracy:  {results['accuracy']:.3f} ({results['accuracy']*100:.1f}%)")
    print(f"Precision: {results['precision']:.3f}")
    print(f"Recall:    {results['recall']:.3f}")
    print(f"F1-Score:  {results['f1_score']:.3f}")
    
    print(f"\n📋 CLASSIFICATION REPORT:")
    print(classification_report(results['true_labels'], results['predictions'],
                              target_names=['Bad Posture', 'Good Posture']))
    
    print(f"\n🎯 CONFUSION MATRIX:")
    print("Predicted:")
    print("           Bad  Good")
    print(f"Actual Bad: {results['confusion_matrix'][0,0]:3d}   {results['confusion_matrix'][0,1]:3d}")
    print(f"     Good: {results['confusion_matrix'][1,0]:3d}   {results['confusion_matrix'][1,1]:3d}")
    
    # Calculate specific metrics
    tn, fp, fn, tp = results['confusion_matrix'].ravel()
    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0
    sensitivity = tp / (tp + fn) if (tp + fn) > 0 else 0
    
    print(f"\n🔍 ADDITIONAL METRICS:")
    print(f"Sensitivity (True Positive Rate): {sensitivity:.3f}")
    print(f"Specificity (True Negative Rate): {specificity:.3f}")
    print(f"False Positive Rate: {fp/(fp+tn):.3f}" if (fp+tn) > 0 else "False Positive Rate: 0.000")
    print(f"False Negative Rate: {fn/(fn+tp):.3f}" if (fn+tp) > 0 else "False Negative Rate: 0.000")

def main():
    parser = argparse.ArgumentParser(description='Evaluate posture model performance')
    parser.add_argument('--csv_path', type=str, required=True,
                        help='Path to CSV file with test data')
    parser.add_argument('--model_path', type=str, default='posture_model.h5',
                        help='Path to trained model')
    
    args = parser.parse_args()
    
    print("🔍 Starting model evaluation...")
    print(f"Test data: {args.csv_path}")
    print(f"Model: {args.model_path}")
    
    # Load model
    try:
        model = PostureModel(model_path=args.model_path)
        model.load_model()
        print("✅ Model loaded successfully")
    except Exception as e:
        print(f"❌ Failed to load model: {e}")
        return
    
    # Load test data
    try:
        images, labels, failed_urls = load_test_data(args.csv_path)
        if len(images) == 0:
            print("❌ No valid test data loaded")
            return
    except Exception as e:
        print(f"❌ Failed to load test data: {e}")
        return
    
    # Evaluate model
    print("\n🎯 Evaluating model performance...")
    results = evaluate_model(model, images, labels)
    
    # Print results
    print_detailed_report(results)
    
    # Plot results
    plot_results(results)
    
    # Recommendations
    print(f"\n💡 RECOMMENDATIONS:")
    
    if results['accuracy'] < 0.7:
        print("⚠️  Low accuracy detected. Consider:")
        print("   - Collecting more training data")
        print("   - Improving image quality")
        print("   - Checking label quality")
        print("   - Adjusting model architecture")
    
    if results['precision'] < 0.7:
        print("⚠️  Low precision detected. Consider:")
        print("   - Reducing false positives")
        print("   - Improving feature extraction")
        print("   - Balancing your dataset")
    
    if results['recall'] < 0.7:
        print("⚠️  Low recall detected. Consider:")
        print("   - Reducing false negatives")
        print("   - Increasing model sensitivity")
        print("   - Adding more positive examples")
    
    if results['accuracy'] > 0.8:
        print("✅ Good performance! Your model is working well.")
    
    print(f"\n📈 Evaluation complete! Results saved to 'model_evaluation.png'")

if __name__ == "__main__":
    main()