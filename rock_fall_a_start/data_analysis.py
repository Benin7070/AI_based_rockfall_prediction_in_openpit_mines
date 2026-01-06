"""
Comprehensive Data Analysis for Rockfall Prediction Dataset
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import plotly.express as px
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import warnings
warnings.filterwarnings('ignore')

class RockfallDataAnalyzer:
    def __init__(self, data_path):
        """Initialize the analyzer with dataset path"""
        self.data_path = data_path
        self.df = None
        self.load_data()
    
    def load_data(self):
        """Load and validate the dataset"""
        try:
            self.df = pd.read_csv(self.data_path)
            print(f"Dataset loaded successfully!")
            print(f"Dataset shape: {self.df.shape}")
            print(f"Columns: {list(self.df.columns)}")
        except Exception as e:
            print(f"Error loading dataset: {e}")
            return None
    
    def basic_info(self):
        """Display basic information about the dataset"""
        print("\n" + "="*60)
        print("BASIC DATASET INFORMATION")
        print("="*60)
        
        print(f"Dataset shape: {self.df.shape}")
        print(f"Memory usage: {self.df.memory_usage(deep=True).sum() / 1024**2:.2f} MB")
        
        print("\nData Types:")
        print(self.df.dtypes)
        
        print("\nMissing Values:")
        missing = self.df.isnull().sum()
        if missing.sum() == 0:
            print("No missing values found!")
        else:
            print(missing[missing > 0])
        
        print("\nTarget Variable Statistics (Factor of Safety):")
        target_stats = self.df['factor_of_safety_FS'].describe()
        print(target_stats)
        
        return target_stats
    
    def exploratory_analysis(self):
        """Perform comprehensive exploratory data analysis"""
        print("\n" + "="*60)
        print("EXPLORATORY DATA ANALYSIS")
        print("="*60)
        
        # Feature categories
        geotechnical_features = ['unit_weight_kN_m3', 'cohesion_kPa', 'friction_angle_deg']
        slope_features = ['slope_angle_deg', 'slope_height_m']
        risk_features = ['crack_probability', 'pore_pressure_ratio']
        displacement_features = ['displacement_mm', 'displacement_velocity_mm_hr', 'displacement_acceleration_mm_hr2']
        environmental_features = ['cumulative_rainfall_24h', 'avg_temp_24h']
        
        # Statistical summary for each category
        categories = {
            'Geotechnical Properties': geotechnical_features,
            'Slope Characteristics': slope_features,
            'Risk Indicators': risk_features,
            'Displacement Measurements': displacement_features,
            'Environmental Factors': environmental_features
        }
        
        for category, features in categories.items():
            print(f"\n{category}:")
            available_features = [f for f in features if f in self.df.columns]
            if available_features:
                print(self.df[available_features].describe().round(3))
        
        # Correlation analysis
        print("\nFeature Correlations with Factor of Safety:")
        correlations = self.df.corr()['factor_of_safety_FS'].sort_values(key=abs, ascending=False)
        print(correlations.drop('factor_of_safety_FS').round(3))
        
        return correlations
    
    def create_visualizations(self):
        """Create comprehensive visualizations"""
        print("\n" + "="*60)
        print("CREATING VISUALIZATIONS")
        print("="*60)
        
        # Set style
        plt.style.use('seaborn-v0_8')
        sns.set_palette("husl")
        
        # 1. Target variable distribution
        fig, axes = plt.subplots(2, 2, figsize=(15, 12))
        fig.suptitle('Factor of Safety Analysis', fontsize=16, fontweight='bold')
        
        # Histogram
        axes[0,0].hist(self.df['factor_of_safety_FS'], bins=50, alpha=0.7, color='skyblue', edgecolor='black')
        axes[0,0].set_title('Distribution of Factor of Safety')
        axes[0,0].set_xlabel('Factor of Safety')
        axes[0,0].set_ylabel('Frequency')
        axes[0,0].grid(True, alpha=0.3)
        
        # Box plot
        axes[0,1].boxplot(self.df['factor_of_safety_FS'])
        axes[0,1].set_title('Factor of Safety Box Plot')
        axes[0,1].set_ylabel('Factor of Safety')
        axes[0,1].grid(True, alpha=0.3)
        
        # Safety categories
        safety_categories = pd.cut(self.df['factor_of_safety_FS'], 
                                 bins=[0, 1.0, 1.5, 2.0, float('inf')], 
                                 labels=['Critical (<1.0)', 'Low (1.0-1.5)', 'Moderate (1.5-2.0)', 'Safe (>2.0)'])
        safety_counts = safety_categories.value_counts()
        
        axes[1,0].pie(safety_counts.values, labels=safety_counts.index, autopct='%1.1f%%', startangle=90)
        axes[1,0].set_title('Safety Level Distribution')
        
        # Cumulative distribution
        sorted_fs = np.sort(self.df['factor_of_safety_FS'])
        cumulative_prob = np.arange(1, len(sorted_fs) + 1) / len(sorted_fs)
        axes[1,1].plot(sorted_fs, cumulative_prob, linewidth=2, color='red')
        axes[1,1].set_title('Cumulative Distribution of Factor of Safety')
        axes[1,1].set_xlabel('Factor of Safety')
        axes[1,1].set_ylabel('Cumulative Probability')
        axes[1,1].grid(True, alpha=0.3)
        
        plt.tight_layout()
        plt.savefig('factor_of_safety_analysis.png', dpi=300, bbox_inches='tight')
        plt.show()
        
        # 2. Feature correlation heatmap
        plt.figure(figsize=(14, 12))
        correlation_matrix = self.df.corr()
        mask = np.triu(np.ones_like(correlation_matrix, dtype=bool))
        
        sns.heatmap(correlation_matrix, mask=mask, annot=True, cmap='RdYlBu_r', center=0,
                   square=True, linewidths=0.5, cbar_kws={"shrink": .8}, fmt='.2f')
        plt.title('Feature Correlation Matrix', fontsize=16, fontweight='bold')
        plt.tight_layout()
        plt.savefig('correlation_heatmap.png', dpi=300, bbox_inches='tight')
        plt.show()
        
        # 3. Feature importance visualization (correlation with target)
        feature_correlations = self.df.corr()['factor_of_safety_FS'].drop('factor_of_safety_FS')
        feature_correlations_abs = feature_correlations.abs().sort_values(ascending=True)
        
        plt.figure(figsize=(12, 8))
        colors = ['red' if x < 0 else 'green' for x in feature_correlations[feature_correlations_abs.index]]
        bars = plt.barh(range(len(feature_correlations_abs)), feature_correlations_abs.values, color=colors, alpha=0.7)
        plt.yticks(range(len(feature_correlations_abs)), feature_correlations_abs.index, rotation=0)
        plt.xlabel('Absolute Correlation with Factor of Safety')
        plt.title('Feature Importance (Correlation Analysis)', fontsize=14, fontweight='bold')
        plt.grid(True, alpha=0.3, axis='x')
        
        # Add value labels on bars
        for i, bar in enumerate(bars):
            width = bar.get_width()
            plt.text(width + 0.01, bar.get_y() + bar.get_height()/2, 
                    f'{width:.3f}', ha='left', va='center', fontweight='bold')
        
        plt.tight_layout()
        plt.savefig('feature_importance.png', dpi=300, bbox_inches='tight')
        plt.show()
        
        print("Visualizations saved as PNG files!")
    
    def safety_analysis(self):
        """Analyze safety levels and risk factors"""
        print("\n" + "="*60)
        print("SAFETY LEVEL ANALYSIS")
        print("="*60)
        
        # Define safety categories
        conditions = [
            (self.df['factor_of_safety_FS'] < 1.0),
            (self.df['factor_of_safety_FS'] >= 1.0) & (self.df['factor_of_safety_FS'] < 1.5),
            (self.df['factor_of_safety_FS'] >= 1.5) & (self.df['factor_of_safety_FS'] < 2.0),
            (self.df['factor_of_safety_FS'] >= 2.0)
        ]
        choices = ['Critical', 'Low', 'Moderate', 'Safe']
        
        self.df['safety_level'] = np.select(conditions, choices, default='Unknown')
        
        # Safety level distribution
        safety_dist = self.df['safety_level'].value_counts()
        print("🚨 Safety Level Distribution:")
        for level, count in safety_dist.items():
            percentage = (count / len(self.df)) * 100
            print(f"   {level}: {count} samples ({percentage:.1f}%)")
        
        # Risk factor analysis for critical cases
        critical_cases = self.df[self.df['safety_level'] == 'Critical']
        if len(critical_cases) > 0:
            print(f"\n🔴 Critical Cases Analysis ({len(critical_cases)} samples):")
            print("   Average characteristics of critical cases:")
            critical_stats = critical_cases.describe()
            
            # Key risk indicators for critical cases
            risk_indicators = ['slope_angle_deg', 'slope_height_m', 'crack_probability', 
                             'pore_pressure_ratio', 'displacement_mm', 'cumulative_rainfall_24h']
            
            for indicator in risk_indicators:
                if indicator in critical_cases.columns:
                    avg_critical = critical_cases[indicator].mean()
                    avg_overall = self.df[indicator].mean()
                    print(f"   {indicator}: {avg_critical:.3f} (vs overall avg: {avg_overall:.3f})")
        
        return safety_dist
    
    def generate_report(self):
        """Generate comprehensive analysis report"""
        print("\n" + "="*60)
        print("📋 GENERATING ANALYSIS REPORT")
        print("="*60)
        
        report = []
        report.append("# Rockfall Prediction Dataset Analysis Report\n")
        report.append(f"**Dataset:** {self.data_path}\n")
        report.append(f"**Analysis Date:** {pd.Timestamp.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n")
        
        # Basic statistics
        report.append("## Dataset Overview\n")
        report.append(f"- **Total Samples:** {len(self.df):,}\n")
        report.append(f"- **Features:** {len(self.df.columns)-1}\n")
        report.append(f"- **Target Variable:** factor_of_safety_FS\n\n")
        
        # Target variable statistics
        target_stats = self.df['factor_of_safety_FS'].describe()
        report.append("## Factor of Safety Statistics\n")
        report.append(f"- **Mean:** {target_stats['mean']:.3f}\n")
        report.append(f"- **Std:** {target_stats['std']:.3f}\n")
        report.append(f"- **Min:** {target_stats['min']:.3f}\n")
        report.append(f"- **Max:** {target_stats['max']:.3f}\n\n")
        
        # Safety level distribution
        safety_dist = self.df['safety_level'].value_counts()
        report.append("## Safety Level Distribution\n")
        for level, count in safety_dist.items():
            percentage = (count / len(self.df)) * 100
            report.append(f"- **{level}:** {count:,} samples ({percentage:.1f}%)\n")
        
        # Top correlations
        correlations = self.df.corr()['factor_of_safety_FS'].drop('factor_of_safety_FS')
        top_positive = correlations.nlargest(3)
        top_negative = correlations.nsmallest(3)
        
        report.append("\n## Key Feature Correlations\n")
        report.append("### Strongest Positive Correlations:\n")
        for feature, corr in top_positive.items():
            report.append(f"- **{feature}:** {corr:.3f}\n")
        
        report.append("\n### Strongest Negative Correlations:\n")
        for feature, corr in top_negative.items():
            report.append(f"- **{feature}:** {corr:.3f}\n")
        
        # Recommendations
        report.append("\n## Recommendations for Model Development\n")
        report.append("1. **Feature Engineering:** Consider creating interaction terms between highly correlated features\n")
        report.append("2. **Data Balancing:** Address class imbalance if present in safety levels\n")
        report.append("3. **Feature Selection:** Focus on features with high correlation to target variable\n")
        report.append("4. **Cross-Validation:** Use stratified sampling based on safety levels\n")
        report.append("5. **Model Evaluation:** Use appropriate metrics for safety-critical applications\n")
        
        # Save report
        with open('dataset_analysis_report.md', 'w') as f:
            f.writelines(report)
        
        print("Analysis report saved as 'dataset_analysis_report.md'")
        return report

def main():
    """Main analysis function"""
    print("Starting Rockfall Dataset Analysis...")
    
    # Initialize analyzer
    analyzer = RockfallDataAnalyzer('final_dataset.csv')
    
    if analyzer.df is not None:
        # Perform analysis
        analyzer.basic_info()
        analyzer.exploratory_analysis()
        analyzer.create_visualizations()
        analyzer.safety_analysis()
        analyzer.generate_report()
        
        print("\n" + "="*60)
        print("ANALYSIS COMPLETE!")
        print("="*60)
        print("Generated files:")
        print("   - factor_of_safety_analysis.png")
        print("   - correlation_heatmap.png") 
        print("   - feature_importance.png")
        print("   - dataset_analysis_report.md")
    else:
        print("Analysis failed due to data loading issues.")

if __name__ == "__main__":
    main()
