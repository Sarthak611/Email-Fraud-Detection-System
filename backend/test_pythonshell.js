const { PythonShell } = require('python-shell');
const path = require('path');

console.log('Testing PythonShell with email_fraud_detector.py...');
console.log('Current directory:', process.cwd());

const options = {
  mode: 'text',
  pythonOptions: ['-u'],
  scriptPath: path.join(__dirname, 'ml'),
  args: ['train'],
  encoding: 'utf8'
};

console.log('PythonShell options:');
console.log('  scriptPath:', options.scriptPath);
console.log('  args:', options.args);

PythonShell.run('email_fraud_detector.py', options, (err, results) => {
  if (err) {
    console.error('❌ PythonShell ERROR:');
    console.error('Message:', err.message);
    console.error('Stack:', err.stack);
    if (err.trace) {
      console.error('Trace:', err.trace);
    }
  } else {
    console.log('✅ PythonShell SUCCESS! Results:');
    if (results && results.length > 0) {
      results.forEach((line, index) => {
        console.log(`  [${index}] ${line}`);
      });
    } else {
      console.log('  No results returned');
    }
  }
});