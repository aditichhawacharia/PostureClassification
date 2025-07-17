import cv2
import mediapipe as mp
import numpy as np
import streamlit as st
import math
from posture_model import PostureModel

def analyze_posture(image):
    """Analyze posture using MediaPipe landmarks"""
    mp_pose = mp.solutions.pose
    pose = mp_pose.Pose(static_image_mode=True, min_detection_confidence=0.5)
    results = pose.process(image)

    if not results.pose_landmarks:
        return None, None

    landmarks = results.pose_landmarks.landmark
    
    def get_landmark(landmark_id):
        lm = landmarks[landmark_id]
        return np.array([lm.x, lm.y])

    # Get key landmarks
    left_shoulder = get_landmark(mp_pose.PoseLandmark.LEFT_SHOULDER.value)
    right_shoulder = get_landmark(mp_pose.PoseLandmark.RIGHT_SHOULDER.value)
    left_ear = get_landmark(mp_pose.PoseLandmark.LEFT_EAR.value)
    right_ear = get_landmark(mp_pose.PoseLandmark.RIGHT_EAR.value)
    left_hip = get_landmark(mp_pose.PoseLandmark.LEFT_HIP.value)
    right_hip = get_landmark(mp_pose.PoseLandmark.RIGHT_HIP.value)
    nose = get_landmark(mp_pose.PoseLandmark.NOSE.value)
    
    # Calculate midpoints
    mid_shoulder = (left_shoulder + right_shoulder) / 2
    mid_ear = (left_ear + right_ear) / 2
    mid_hip = (left_hip + right_hip) / 2
    
    analysis = {}
    
    # Forward head posture
    forward_head_distance = mid_ear[0] - mid_shoulder[0]
    analysis['forward_head_distance'] = forward_head_distance
    analysis['forward_head_binary'] = 1 if forward_head_distance > 0.08 else 0
    
    # Shoulder imbalance
    shoulder_height_diff = abs(left_shoulder[1] - right_shoulder[1])
    analysis['shoulder_imbalance'] = shoulder_height_diff
    analysis['shoulder_imbalance_binary'] = 1 if shoulder_height_diff > 0.05 else 0
    
    # Head tilt
    head_tilt_angle = abs(math.atan2(right_ear[1] - left_ear[1], right_ear[0] - left_ear[0]))
    analysis['head_tilt'] = head_tilt_angle
    analysis['head_tilt_binary'] = 1 if head_tilt_angle > 0.2 else 0
    
    # Slouching
    slouch_distance = mid_shoulder[0] - mid_hip[0]
    analysis['slouch_distance'] = slouch_distance
    analysis['slouching_binary'] = 1 if slouch_distance > 0.05 else 0
    
    # Overall alignment
    head_shoulder_offset = abs(mid_ear[0] - mid_shoulder[0])
    shoulder_hip_offset = abs(mid_shoulder[0] - mid_hip[0])
    total_misalignment = head_shoulder_offset + shoulder_hip_offset
    analysis['total_misalignment'] = total_misalignment
    analysis['alignment_binary'] = 1 if total_misalignment > 0.12 else 0
    
    # Neck angle
    neck_vector = mid_ear - mid_shoulder
    torso_vector = mid_shoulder - mid_hip
    
    dot_product = np.dot(neck_vector, torso_vector)
    norms = np.linalg.norm(neck_vector) * np.linalg.norm(torso_vector)
    
    if norms > 0:
        neck_angle = math.acos(np.clip(dot_product / norms, -1, 1))
        neck_angle_degrees = math.degrees(neck_angle)
        analysis['neck_angle'] = neck_angle_degrees
        analysis['neck_angle_binary'] = 1 if abs(neck_angle_degrees - 90) > 25 else 0
    else:
        analysis['neck_angle_binary'] = 0
    
    # Create feature vector for ML model
    feature_vector = np.array([
        forward_head_distance,
        shoulder_height_diff,
        head_tilt_angle,
        slouch_distance,
        total_misalignment,
        analysis.get('neck_angle', 90) / 90.0  # Normalize neck angle
    ])
    
    analysis['feature_vector'] = feature_vector
    
    return analysis, results

def get_posture_issues_and_recommendations(analysis):
    """Get human-readable issues and recommendations based on binary classifications"""
    issues = []
    recommendations = []
    
    if analysis['forward_head_binary'] == 1:
        issues.append("Forward head posture detected")
        recommendations.append({
            'issue': 'Forward Head Posture',
            'tips': [
                'Tuck your chin back',
                'Imagine a string pulling the top of your head up',
                'Keep your ears aligned over your shoulders'
            ]
        })
    
    if analysis['shoulder_imbalance_binary'] == 1:
        issues.append("Uneven shoulders")
        recommendations.append({
            'issue': 'Shoulder Imbalance',
            'tips': [
                'Check if you\'re carrying weight on one side',
                'Practice shoulder blade squeezes',
                'Be aware of which shoulder tends to be higher'
            ]
        })
    
    if analysis['head_tilt_binary'] == 1:
        issues.append("Head tilted to one side")
        recommendations.append({
            'issue': 'Head Tilt',
            'tips': [
                'Practice head alignment exercises',
                'Check your workspace ergonomics',
                'Be mindful of phone/computer screen positioning'
            ]
        })
    
    if analysis['slouching_binary'] == 1:
        issues.append("Slouching/rounded shoulders")
        recommendations.append({
            'issue': 'Slouching',
            'tips': [
                'Pull your shoulder blades back and down',
                'Engage your core muscles',
                'Keep your chest open'
            ]
        })
    
    if analysis['alignment_binary'] == 1:
        issues.append("Poor overall alignment")
        recommendations.append({
            'issue': 'Overall Alignment',
            'tips': [
                'Practice standing against a wall',
                'Focus on stacking head over shoulders over hips',
                'Consider ergonomic adjustments to your workspace'
            ]
        })
    
    if analysis['neck_angle_binary'] == 1:
        issues.append("Poor neck angle")
        recommendations.append({
            'issue': 'Neck Angle',
            'tips': [
                'Adjust your screen to eye level',
                'Practice neck stretches',
                'Maintain neutral neck position'
            ]
        })
    
    return issues, recommendations

def draw_pose_landmarks(image, results):
    """Draw pose landmarks on the image"""
    mp_pose = mp.solutions.pose
    mp_drawing = mp.solutions.drawing_utils
    
    annotated_image = image.copy()
    
    if results.pose_landmarks:
        mp_drawing.draw_landmarks(
            annotated_image,
            results.pose_landmarks,
            mp_pose.POSE_CONNECTIONS,
            landmark_drawing_spec=mp_drawing.DrawingSpec(color=(0, 255, 0), thickness=2, circle_radius=2),
            connection_drawing_spec=mp_drawing.DrawingSpec(color=(255, 0, 0), thickness=2)
        )
    
    return annotated_image

# Initialize the ML model
@st.cache_resource
def load_posture_model():
    """Load the trained posture model"""
    try:
        model = PostureModel()
        model.load_model()
        return model
    except FileNotFoundError:
        st.error("Trained model not found. Please train the model first using posture_model.py")
        return None

# Streamlit UI
st.title("🔍 AI Posture Analyzer")
st.write("Upload an image to get a detailed posture analysis using computer vision and machine learning.")

st.sidebar.header("📋 Tips for Best Results")
st.sidebar.write("""
- Stand facing the camera
- Ensure good lighting
- Show full upper body (head to hips)
- Avoid baggy clothing
- Take photo from side view for best analysis
""")

# Load ML model
ml_model = load_posture_model()

uploaded_file = st.file_uploader("Upload an image of posture", type=["jpg", "png", "jpeg"])

if uploaded_file and ml_model:
    file_bytes = np.asarray(bytearray(uploaded_file.read()), dtype=np.uint8)
    img_bgr = cv2.imdecode(file_bytes, 1)
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)

    col1, col2 = st.columns(2)
    
    with col1:
        st.subheader("Original Image")
        st.image(img_rgb, caption="Uploaded Image", use_column_width=True)

    with st.spinner("Analyzing posture..."):
        # Get landmark analysis
        analysis, pose_results = analyze_posture(img_rgb)
        
        # Get ML prediction
        ml_prediction = ml_model.predict(img_rgb)
        
    if analysis is None:
        st.error("❌ No pose detected. Please upload a clearer image showing a person's full upper body.")
    else:
        with col2:
            st.subheader("Pose Detection")
            annotated_img = draw_pose_landmarks(img_rgb, pose_results)
            st.image(annotated_img, caption="Detected Pose", use_column_width=True)
        
        st.subheader("🎯 AI Posture Assessment")
        
        # Display ML prediction
        col1, col2 = st.columns(2)
        
        with col1:
            st.subheader("🤖 AI Prediction")
            if ml_prediction['binary_prediction'] == 1:
                st.success(f"✅ **{ml_prediction['posture_quality']} Posture**")
            else:
                st.error(f"❌ **{ml_prediction['posture_quality']} Posture**")
            
            st.metric("Confidence", f"{ml_prediction['confidence']:.2f}", 
                     help="How confident the AI is in its prediction (0-1)")
            st.metric("Probability Score", f"{ml_prediction['probability']:.3f}", 
                     help="Raw probability of good posture (0-1)")
        
        with col2:
            st.subheader("📊 Detailed Analysis")
            issues, recommendations = get_posture_issues_and_recommendations(analysis)
            
            st.write("**Issues Detected:**")
            if issues:
                for issue in issues:
                    st.write(f"• {issue}")
            else:
                st.write("No major issues detected!")
        
        # Technical measurements
        st.subheader("📏 Technical Measurements")
        
        col1, col2, col3 = st.columns(3)
        
        with col1:
            st.metric("Forward Head", f"{analysis['forward_head_distance']:.3f}", 
                     delta=f"Binary: {analysis['forward_head_binary']}")
            st.metric("Shoulder Imbalance", f"{analysis['shoulder_imbalance']:.3f}", 
                     delta=f"Binary: {analysis['shoulder_imbalance_binary']}")
        
        with col2:
            st.metric("Head Tilt", f"{analysis['head_tilt']:.3f}", 
                     delta=f"Binary: {analysis['head_tilt_binary']}")
            st.metric("Slouch Distance", f"{analysis['slouch_distance']:.3f}", 
                     delta=f"Binary: {analysis['slouching_binary']}")
        
        with col3:
            st.metric("Total Misalignment", f"{analysis['total_misalignment']:.3f}", 
                     delta=f"Binary: {analysis['alignment_binary']}")
            if 'neck_angle' in analysis:
                st.metric("Neck Angle", f"{analysis['neck_angle']:.1f}°", 
                         delta=f"Binary: {analysis['neck_angle_binary']}")
        
        # Recommendations
        if recommendations:
            st.subheader("💡 Personalized Recommendations")
            
            for rec in recommendations:
                with st.expander(f"📋 {rec['issue']}"):
                    for tip in rec['tips']:
                        st.write(f"• {tip}")
        
        # Feature vector for debugging
        if st.checkbox("Show Feature Vector (Debug)"):
            st.subheader("🔧 Feature Vector")
            st.write("Features used by the ML model:")
            feature_names = [
                "Forward Head Distance",
                "Shoulder Height Difference", 
                "Head Tilt Angle",
                "Slouch Distance",
                "Total Misalignment",
                "Normalized Neck Angle"
            ]
            
            for i, (name, value) in enumerate(zip(feature_names, analysis['feature_vector'])):
                st.write(f"• {name}: {value:.3f}")

elif uploaded_file and not ml_model:
    st.error("❌ ML model not loaded. Please ensure the trained model file exists.")