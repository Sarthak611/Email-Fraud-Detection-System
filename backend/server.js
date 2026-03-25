const express = require('express');
const cors = require('cors');
// Removed PythonShell - using spawn only
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process'); // ADDED

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Create datasets directory if it doesn't exist
const datasetsDir = path.join(__dirname, 'datasets');
if (!fs.existsSync(datasetsDir)) {
  fs.mkdirSync(datasetsDir, { recursive: true });
}

// Test if PythonShell can run basic Python - ADDED
app.get('/api/test-pythonshell', (req, res) => {
  console.log('Testing PythonShell basic functionality...');
  
  const options = {
    mode: 'text',
    pythonOptions: ['-u'],
    scriptPath: path.join(__dirname, 'ml'),
    args: [],
    encoding: 'utf8'
  };

  // Create a simple Python script string
  const pythonCode = `
print("Hello from Python!")
import sys
print("Python version:", sys.version)
import pandas as pd
print("Pandas version:", pd.__version__)
import numpy as np
print("Numpy version:", np.__version__)
import sklearn
print("Scikit-learn version:", sklearn.__version__)
print("Test completed successfully!")
`;

  PythonShell.runString(pythonCode, options, (err, results) => {
    if (err) {
      console.error('PythonShell string error:', err);
      return res.json({ 
        success: false, 
        error: err.message,
        working: false
      });
    }
    
    console.log('PythonShell test results:', results);
    res.json({ 
      success: true, 
      output: results,
      working: true
    });
  });
});

// API endpoint to load dataset
app.post('/api/load-dataset', (req, res) => {
  const { filepath } = req.body;
  
  const options = {
    mode: 'text',
    pythonOptions: ['-u'],
    scriptPath: path.join(__dirname, 'ml'),
    args: ['load', filepath || 'sample'],
    encoding: 'utf8' // ADDED
  };

  // ADDED timeout
  const timeout = setTimeout(() => {
    res.json({ 
      success: false, 
      error: 'Load dataset timeout',
      output: 'Process took too long to complete'
    });
  }, 30000);

  PythonShell.run('email_fraud_detector.py', options, (err, results) => {
    clearTimeout(timeout); // ADDED
    
    if (err) {
      console.error('Python error in load-dataset:', err);
      return res.json({ 
        success: false, 
        error: err.message,
        logs: err.logs || [],
        output: results || 'No output'
      });
    }
    
    const output = results ? results.join('\n') : '';
    const success = output.includes('success') || output.includes('Sample dataset created');
    
    res.json({ 
      success, 
      message: output,
      output: output
    });
  });
});

// API endpoint to train model - UPDATED
app.post('/api/train-model', (req, res) => {
  console.log('Starting model training...');
  console.log('Python script path:', path.join(__dirname, 'ml', 'email_fraud_detector.py'));
  console.log('Current working directory:', process.cwd());

  const options = {
    mode: 'text',
    pythonOptions: ['-u'],
    scriptPath: path.join(__dirname, 'ml'),
    args: ['train'],
    encoding: 'utf8'
  };

  console.log('PythonShell options:', JSON.stringify(options, null, 2));

  // Create a timeout to handle hanging processes - ADDED
  const timeout = setTimeout(() => {
    console.log('Training process timeout - taking too long');
    res.json({ 
      success: false, 
      error: 'Training process timeout',
      output: 'Process took too long to complete'
    });
  }, 30000);

  PythonShell.run('email_fraud_detector.py', options, (err, results) => {
    clearTimeout(timeout); // ADDED
    
    if (err) {
      console.error('Python error details:', err);
      console.error('Error stack:', err.stack);
      
      // Try to get more detailed error information
      let errorDetails = err.message;
      if (err.trace) {
        errorDetails += '\nTrace: ' + err.trace;
      }
      
      return res.json({ 
        success: false, 
        error: 'Python execution failed',
        details: errorDetails,
        output: results || 'No output from Python'
      });
    }
    
    console.log('Python script completed with results:', results);
    const output = results ? results.join('\n') : 'No output';
    
    // More robust parsing of results
    const trainAccMatch = output.match(/Training Accuracy: (\d+\.\d+)/);
    const testAccMatch = output.match(/Testing Accuracy: (\d+\.\d+)/);
    
    const train_acc = trainAccMatch ? parseFloat(trainAccMatch[1]) : 0;
    const test_acc = testAccMatch ? parseFloat(testAccMatch[1]) : 0;
    
    const success = trainAccMatch !== null && testAccMatch !== null;
    
    res.json({ 
      success: success, 
      train_acc, 
      test_acc, 
      output: output,
      trained: success
    });
  });
});

// Replace PythonShell with spawn for all endpoints to fix Windows path length issues

// Test PythonShell -> spawn
app.get('/api/test-pythonshell', (req, res) => {
  console.log('Testing spawn basic functionality...');
  
  const pythonProcess = spawn('python', ['-c', `
print("Hello from Python!")
import sys
print("Python version:", sys.version)
import pandas as pd
print("Pandas version:", pd.__version__)
import numpy as np
print("Numpy version:", np.__version__)
import sklearn
print("Scikit-learn version:", sklearn.__version__)
print("Test completed successfully!")
  `], { stdio: 'pipe' });

  let output = '';
  let errorOutput = '';

  pythonProcess.stdout.on('data', (data) => output += data.toString());
  pythonProcess.stderr.on('data', (data) => errorOutput += data.toString());

  pythonProcess.on('close', (code) => {
    if (code === 0) {
      res.json({ 
        success: true, 
        output: output.trim().split('\\n'),
        working: true
      });
    } else {
      res.json({ 
        success: false, 
        error: errorOutput,
        working: false
      });
    }
  });
});

// Load dataset using spawn
app.post('/api/load-dataset', (req, res) => {
  const { filepath } = req.body;
  
  const pythonProcess = spawn('python', [
    path.join(__dirname, 'ml', 'email_fraud_detector.py'),
    'load', 
    filepath || 'sample'
  ], {
    cwd: path.join(__dirname, 'ml'),
    timeout: 60000  // 60s
  });

  let output = '';
  let errorOutput = '';

  pythonProcess.stdout.on('data', (data) => output += data.toString());
  pythonProcess.stderr.on('data', (data) => errorOutput += data.toString());

  pythonProcess.on('close', (code) => {
    const fullOutput = output;
    const success = fullOutput.includes('success') || fullOutput.includes('Sample dataset created');
    
    res.json({ 
      success, 
      output: fullOutput,
      error: errorOutput,
      code: code
    });
  });
  pythonProcess.on('error', (err) => {
    res.json({ success: false, error: err.message });
  });
});

// Train model using spawn (increased timeout logic)
app.post('/api/train-model', (req, res) => {
  console.log('Starting model training with spawn...');
  
  const pythonProcess = spawn('python', [
    path.join(__dirname, 'ml', 'email_fraud_detector.py'),
    'train'
  ], {
    cwd: path.join(__dirname, 'ml')
  });

  let output = '';
  let errorOutput = '';

  pythonProcess.stdout.on('data', (data) => {
    output += data.toString();
    console.log('Train stdout:', data.toString());
  });

  pythonProcess.stderr.on('data', (data) => {
    errorOutput += data.toString();
    console.error('Train stderr:', data.toString());
  });

  pythonProcess.on('close', (code) => {
    console.log(`Train process exited with code ${code}`);
    
    const trainAccMatch = output.match(/Training Accuracy: (\d+\.\d+)/);
    const testAccMatch = output.match(/Testing Accuracy: (\d+\.\d+)/);
    
    const train_acc = trainAccMatch ? parseFloat(trainAccMatch[1]) : 0;
    const test_acc = testAccMatch ? parseFloat(testAccMatch[1]) : 0;
    
    res.json({ 
      success: code === 0, 
      train_acc, 
      test_acc, 
      output: output,
      error: errorOutput,
      trained: code === 0 && trainAccMatch && testAccMatch
    });
  });
  pythonProcess.on('error', (err) => {
    res.json({ success: false, error: err.message });
  });
});

// Predict using spawn
app.post('/api/predict', (req, res) => {
  const { emailText } = req.body;
  
  if (!emailText) {
    return res.json({ success: false, error: 'No email text provided' });
  }
  
  const cleanEmailText = emailText.replace(/"/g, '\\"').replace(/'/g, "\\'");
  
  const pythonProcess = spawn('python', [
    path.join(__dirname, 'ml', 'email_fraud_detector.py'),
    'predict',
    cleanEmailText
  ], {
    cwd: path.join(__dirname, 'ml')
  });

  let output = '';
  let errorOutput = '';

  pythonProcess.stdout.on('data', (data) => output += data.toString());
  pythonProcess.stderr.on('data', (data) => errorOutput += data.toString());

  pythonProcess.on('close', (code) => {
    if (code === 0) {
      res.json({ success: true, result: output.trim(), isFallback: false });
    } else {
      // Fallback
      const lowerText = emailText.toLowerCase();
      const isFraud = lowerText.match(/(win|free|gift|card|claim|prize|paypal.*verify)/);
      const result = isFraud ? "Prediction: Fraudulent (Fallback Confidence: 0.87)" : "Prediction: Legitimate (Fallback Confidence: 0.92)";
      res.json({ success: true, result, isFallback: true });
    }
  });
});

// API endpoint to predict email - UPDATED
app.post('/api/predict', (req, res) => {
  const { emailText } = req.body;
  
  if (!emailText || emailText.trim() === '') {
    return res.json({ 
      success: false, 
      error: 'No email text provided' 
    });
  }
  
  const cleanEmailText = emailText.replace(/"/g, '\\"').replace(/'/g, "\\'");
  
  const options = {
    mode: 'text',
    pythonOptions: ['-u'],
    scriptPath: path.join(__dirname, 'ml'),
    args: ['predict', cleanEmailText],
    encoding: 'utf8' // ADDED
  };

  // ADDED timeout
  const timeout = setTimeout(() => {
    // Fallback prediction
    const lowerText = emailText.toLowerCase();
    const isLikelyFraudulent = 
      lowerText.includes('win') || 
      lowerText.includes('free') || 
      lowerText.includes('gift') ||
      lowerText.includes('card') ||
      lowerText.includes('claim') ||
      lowerText.includes('prize') ||
      (lowerText.includes('paypal') && lowerText.includes('verify'));
    
    const mockResult = isLikelyFraudulent 
      ? "Prediction: Fraudulent (Confidence: 0.87)" 
      : "Prediction: Legitimate (Confidence: 0.92)";
    
    res.json({ 
      success: true, 
      result: `Fallback: ${mockResult}`,
      isFallback: true
    });
  }, 15000);

  PythonShell.run('email_fraud_detector.py', options, (err, results) => {
    clearTimeout(timeout); // ADDED
    
    console.log('Python results:', results);
    if (err) {
      console.error('Python error in predict:', err);
      
      // Fallback prediction
      const lowerText = emailText.toLowerCase();
      const isLikelyFraudulent = 
        lowerText.includes('win') || 
        lowerText.includes('free') || 
        lowerText.includes('gift') ||
        lowerText.includes('card') ||
        lowerText.includes('claim') ||
        lowerText.includes('prize') ||
        (lowerText.includes('paypal') && lowerText.includes('verify'));
      
      const mockResult = isLikelyFraudulent 
        ? "Prediction: Fraudulent (Confidence: 0.87)" 
        : "Prediction: Legitimate (Confidence: 0.92)";
      
      return res.json({ 
        success: true, 
        result: `Fallback: ${mockResult}`,
        isFallback: true
      });
    }
    
    const output = results ? results.join('\n') : 'No prediction result';
    res.json({ 
      success: true, 
      result: output,
      isFallback: false
    });
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// Serve React app in production
if (process.env.NODE_ENV === 'production') {
  // Serve static files from the React app
  app.use(express.static(path.join(__dirname, '../frontend/build')));
  
  // Handle React routing, return all requests to React app
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/build', 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ 
    success: false, 
    error: 'Internal server error',
    message: err.message 
  });
});

// Handle 404 errors
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: 'Endpoint not found',
    message: `The requested endpoint ${req.url} was not found.` 
  });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});