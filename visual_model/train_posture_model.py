"""
Training script for posture analysis model
Usage: python train_posture_model.py --csv_path your_data.csv
"""

import argparse
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from posture_model import PostureModel
import numpy as np

def analyze_dataset(csv_path):
    """Analyze the dataset before training"""
    print("📊 Analyzing dataset...")
    df = pd.read_csv(csv_path)
    
    print(f"Dataset shape: {df.shape}")
    print("\nColumn names:")
    for col in df.columns:
        print(f"  - {col}")
    
    # Check for posture labels
    posture_cols = ['overall_posture', 'overall posture', 'posture_score']
    label_col = None
    
    for col in posture_cols:
        if col in df.columns:
            label_col = col
            break
    
    if label_col:
        print(f"\nUsing label column: '{label_col}'")
        print(f"Label distribution:")
        print(df[label_col].value_counts().sort_index())
        
        # Check for missing values
        missing_labels = df[label_col].isna().sum()
        missing_urls = df['file_url'].isna().sum()
        
        print(f"\nMissing values:")
        print(f"  - Labels: {missing_labels}")
        print(f"  - URLs: {missing_urls}")
        print(f"  - Valid samples: {len(df) - max(missing_labels, missing_urls)}")
    else:
        print("❌ No posture label column found!")
        print("Available columns:", df.columns.tolist())
        return False
    
    return True

def plot_training_history(history):
    """Plot training history"""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))
    
    # Plot accuracy
    ax1.plot(history.history['accuracy'], label='Training Accuracy')
    ax1.plot(history.history['val_accuracy'], label='Validation Accuracy')
    ax1.set_title('Model Accuracy')
    ax1.set_xlabel('Epoch')
    ax1.set_ylabel('Accuracy')
    ax1.legend()
    ax1.grid(True)
    
    # Plot loss
    ax2.plot(history.history['loss'], label='Training Loss')
    ax2.plot(history.history['val_loss'], label='Validation Loss')
    ax2.set_title('Model Loss')
    ax2.set_xlabel('Epoch')
    ax2.set_ylabel('Loss')
    ax2.legend()
    ax2.grid(True)
    
    plt.tight_layout()
    plt.savefig('training_history.png', dpi=300, bbox_inches='tight')
    plt.show()
    
    print("📈 Training history saved as 'training_history.png'")

def main():
    parser = argparse.ArgumentParser(description='Train posture analysis model')
    parser.add_argument('--csv_path', type=str, required=True,
                        help='Path to CSV file with posture data')
    parser.add_argument('--epochs', type=int, default=50,
                        help='Number of training epochs')
    parser.add_argument('--batch_size', type=int, default=32,
                        help='Batch size for training')
    parser.add_argument('--validation_split', type=float, default=0.2,
                        help='Validation split ratio')
    parser.add_argument('--model_path', type=str, default='posture_model.h5',
                        help='Path to save the trained model')
    
    args = parser.parse_args()
    
    print("🚀 Starting posture model training...")
    print(f"CSV file: {args.csv_path}")
    print(f"Epochs: {args.epochs}")
    print(f"Batch size: {args.batch_size}")
    print(f"Validation split: {args.validation_split}")
    print(f"Model save path: {args.model_path}")
    
    # Analyze dataset
    if not analyze_dataset(args.csv_path):
        print("❌ Dataset analysis failed. Please check your CSV file.")
        return
    
    # Initialize model
    model = PostureModel(model_path=args.model_path)
    
    try:
        # Train model
        history = model.train(
            csv_path=args.csv_path,
            validation_split=args.validation_split,
            epochs=args.epochs,
            batch_size=args.batch_size
        )
        
        # Plot training history
        plot_training_history(history)
        
        # Print final metrics
        final_accuracy = history.history['val_accuracy'][-1]
        final_loss = history.history['val_loss'][-1]
        
        print(f"\n✅ Training completed!")
        print(f"Final validation accuracy: {final_accuracy:.4f}")
        print(f"Final validation loss: {final_loss:.4f}")
        print(f"Model saved to: {args.model_path}")
        
    except Exception as e:
        print(f"❌ Training failed: {str(e)}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    main()