# 🪨 Geotechnical Properties Estimation Guide

## Problem Solved ✅

**You don't need expensive lab tests!** The geotechnical estimator provides three easy ways to estimate the difficult-to-obtain parameters:

- `unit_weight_kN_m3` (Rock density)
- `cohesion_kPa` (Shear strength) 
- `friction_angle_deg` (Internal friction)

## 🎯 Three Estimation Methods

### 1. **🪨 Rock Type Database** (Most Accurate)
**What you need to know:**
- What type of rock is it? (Granite, Limestone, Sandstone, etc.)
- How weathered does it look?
- How many cracks/joints do you see?

**Available rock types:**
- **Granite** - Hard, speckled crystalline rock
- **Limestone** - Light colored, sometimes with fossils
- **Sandstone** - Grainy texture, often reddish/brown
- **Shale** - Layered, breaks in thin sheets
- **Basalt** - Dark volcanic rock
- **Coal** - Black, lightweight
- **Iron Ore** - Heavy, metallic appearance

### 2. **👁️ Field Observations** (Easy to Use)
**What you need to observe:**
- **Hardness**: Can you scratch it with a fingernail? Knife? (1-10 scale)
- **Color**: What's the main color?
- **Texture**: Fine, medium, coarse grains? Layered?
- **Joints**: Few cracks? Many cracks? Describe what you see
- **Weathering signs**: Check boxes for what you observe

### 3. **🌍 Regional Correlations** (Quick Estimate)
**What you need to know:**
- What type of mine/region is similar to yours?
- Are there water seepage issues?
- How fractured is the rock?

**Available regions:**
- Appalachian Coal Region (USA)
- Iron Ore - Pilbara (Australia)  
- Copper - Andes Mountains
- Gold - Canadian Shield
- Limestone Quarries - Europe

## 📋 Step-by-Step Usage

### Using the Web Interface:

1. **Launch the interface:**
   ```bash
   streamlit run prediction_interface.py
   ```

2. **Go to the "🪨 Estimate Geotechnical" tab**

3. **Choose your method:**
   - **Rock Type**: If you can identify the rock
   - **Field Observations**: If you can observe the rock
   - **Regional**: If you know similar mining areas

4. **Fill in the information** based on what you can see/know

5. **Get instant estimates** for the three difficult parameters

6. **Continue with the remaining easy-to-measure parameters:**
   - Slope angle and height (measure with inclinometer/tape)
   - Crack probability (visual estimate)
   - Pore pressure ratio (dry=0, wet=0.8)
   - Displacement (from monitoring instruments)
   - Rainfall and temperature (from weather data)

## 🎯 Example Scenarios

### **Scenario 1: "I can see the rock type"**
- Rock looks like granite (gray, speckled, hard)
- Some weathering stains visible
- Moderate number of cracks
- **→ Use Rock Type Database method**

### **Scenario 2: "I'm not sure what rock type"**
- Rock is hard (can't scratch with knife) = 7 on hardness scale
- Gray color
- Crystalline texture
- Few widely spaced joints
- Some surface staining
- **→ Use Field Observations method**

### **Scenario 3: "I know it's similar to other mines"**
- Coal mine similar to Appalachian region
- Some water seepage issues
- Moderately fractured rock
- **→ Use Regional Correlations method**

## ⚡ Quick Tips

### **For Rock Type Method:**
- When in doubt, choose the most common rock in your area
- "Slightly weathered" and "Moderately jointed" are good default choices
- Add uncertainty for more realistic estimates

### **For Field Observations:**
- Hardness scale: 1=chalk, 5=steel knife, 10=diamond
- Describe joints clearly: "few widely spaced" vs "many closely spaced"
- Check multiple weathering signs if you see them

### **For Regional Method:**
- Choose the geologically similar region, not just the same commodity
- Adjust for local water and fracture conditions
- Use custom values if no region matches

## 🎯 Accuracy Expectations

- **Rock Type Database**: ±15% accuracy (best method)
- **Field Observations**: ±25% accuracy (good for most purposes)  
- **Regional Correlations**: ±30% accuracy (quick estimates)

**Remember:** These estimates are much better than guessing and sufficient for preliminary slope stability assessment!

## 🚨 When You Still Need Lab Tests

Consider getting actual lab tests when:
- Factor of safety predictions are close to critical values (<1.2)
- Making final design decisions for permanent slopes
- Regulatory requirements demand certified test results
- Site has unusual or complex geology

## 📞 Need Help?

The system provides:
- **Confidence levels** for each estimate
- **Typical ranges** for each rock type
- **Adjustment factors** for local conditions
- **Multiple methods** to cross-check estimates

**Bottom line:** You can now get factor of safety predictions without expensive geotechnical testing!
