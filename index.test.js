const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const {
  generate,
  parseCSV,
  applyTemplate,
  parseArgs
} = require('./index');

// Mock fs module
jest.mock('fs');

describe('parseCSV', () => {
  test('parses simple CSV', () => {
    const csv = 'name,age,city\nAlice,30,Boston\nBob,25,Seattle';
    const result = parseCSV(csv);
    
    expect(result).toEqual([
      ['name', 'age', 'city'],
      ['Alice', '30', 'Boston'],
      ['Bob', '25', 'Seattle']
    ]);
  });

  test('handles quoted fields with commas', () => {
    const csv = 'name,address\nAlice,"123 Main St, Apt 4"\nBob,"456 Oak Ave"';
    const result = parseCSV(csv);
    
    expect(result).toEqual([
      ['name', 'address'],
      ['Alice', '123 Main St, Apt 4'],
      ['Bob', '456 Oak Ave']
    ]);
  });

  test('handles escaped quotes', () => {
    const csv = 'name,quote\nAlice,"She said ""Hello"""\nBob,"He said ""Goodbye"""';
    const result = parseCSV(csv);
    
    expect(result).toEqual([
      ['name', 'quote'],
      ['Alice', 'She said "Hello"'],
      ['Bob', 'He said "Goodbye"']
    ]);
  });

  test('handles different line endings', () => {
    const csv = 'name,age\r\nAlice,30\rBob,25\nCharlie,35';
    const result = parseCSV(csv);
    
    expect(result).toEqual([
      ['name', 'age'],
      ['Alice', '30'],
      ['Bob', '25'],
      ['Charlie', '35']
    ]);
  });

  test('handles empty fields', () => {
    const csv = 'name,middle,last\nAlice,,Smith\nBob,M,Jones';
    const result = parseCSV(csv);
    
    expect(result).toEqual([
      ['name', 'middle', 'last'],
      ['Alice', '', 'Smith'],
      ['Bob', 'M', 'Jones']
    ]);
  });

  test('handles trailing newline', () => {
    const csv = 'name,age\nAlice,30\n';
    const result = parseCSV(csv);
    
    expect(result).toEqual([
      ['name', 'age'],
      ['Alice', '30']
    ]);
  });
});

describe('applyTemplate', () => {
  test('replaces placeholders with column names', () => {
    const template = 'Hello [name], you are [age] years old.';
    const row = ['Alice', '30', 'Boston'];
    const headers = ['name', 'age', 'city'];
    
    const result = applyTemplate(template, row, headers);
    
    expect(result).toBe('Hello Alice, you are 30 years old.');
  });

  test('replaces placeholders with column indices', () => {
    const template = 'Hello [0], you are [1] years old.';
    const row = ['Alice', '30', 'Boston'];
    
    const result = applyTemplate(template, row);
    
    expect(result).toBe('Hello Alice, you are 30 years old.');
  });

  test('handles escaped brackets', () => {
    const template = 'Use \\[brackets\\] for [name].';
    const row = ['Alice', '30'];
    const headers = ['name', 'age'];
    
    const result = applyTemplate(template, row, headers);
    
    expect(result).toBe('Use [brackets] for Alice.');
  });

  test('applies default values for empty fields', () => {
    const template = 'Hello [name], age: [age]';
    const row = ['Alice', ''];
    const headers = ['name', 'age'];
    const defaults = { age: 'Unknown' };
    
    const result = applyTemplate(template, row, headers, defaults);
    
    expect(result).toBe('Hello Alice, age: Unknown');
  });

  test('trims whitespace from values', () => {
    const template = 'Name: [name], Age: [age]';
    const row = ['  Alice  ', '  30  '];
    const headers = ['name', 'age'];
    
    const result = applyTemplate(template, row, headers);
    
    expect(result).toBe('Name: Alice, Age: 30');
  });

  test('handles missing columns gracefully', () => {
    const template = 'Hello [name], city: [city]';
    const row = ['Alice', '30'];
    const headers = ['name', 'age'];
    
    const result = applyTemplate(template, row, headers);
    
    expect(result).toBe('Hello Alice, city: ');
  });

  test('handles placeholders with whitespace', () => {
    const template = 'Hello [ name ], you are [ age ].';
    const row = ['Alice', '30'];
    const headers = ['name', 'age'];
    
    const result = applyTemplate(template, row, headers);
    
    expect(result).toBe('Hello Alice, you are 30.');
  });
});

describe('parseArgs', () => {
  test('parses positional arguments', () => {
    const args = ['data.csv', 'template.txt', 'output.txt'];
    const result = parseArgs(args);
    
    expect(result.csvPath).toBe('data.csv');
    expect(result.templatePath).toBe('template.txt');
    expect(result.outputPath).toBe('output.txt');
  });

  test('parses named arguments', () => {
    const args = [
      '--csv', 'data.csv',
      '--template', 'template.txt',
      '--output', 'output.txt'
    ];
    const result = parseArgs(args);
    
    expect(result.csvPath).toBe('data.csv');
    expect(result.templatePath).toBe('template.txt');
    expect(result.outputPath).toBe('output.txt');
  });

  test('parses --no-headers flag', () => {
    const args = ['data.csv', 'template.txt', 'output.txt', '--no-headers'];
    const result = parseArgs(args);
    
    expect(result.hasHeaders).toBe(false);
  });

  test('parses --headers flag', () => {
    const args = ['data.csv', 'template.txt', 'output.txt', '--headers'];
    const result = parseArgs(args);
    
    expect(result.hasHeaders).toBe(true);
  });

  test('parses default values', () => {
    const args = [
      'data.csv', 'template.txt', 'output.txt',
      '--default', 'name=Unknown',
      '--default', 'age=0'
    ];
    const result = parseArgs(args);
    
    expect(result.defaults).toEqual({
      name: 'Unknown',
      age: '0'
    });
  });

  test('handles mixed positional and named arguments', () => {
    const args = [
      'data.csv',
      '--template', 'template.txt',
      '--output', 'output.txt',
      '--no-headers'
    ];
    const result = parseArgs(args);
    
    expect(result.csvPath).toBe('data.csv');
    expect(result.templatePath).toBe('template.txt');
    expect(result.outputPath).toBe('output.txt');
    expect(result.hasHeaders).toBe(false);
  });
});

describe('generate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('generates output with headers', async () => {
    const csvContent = 'name,age\nAlice,30\nBob,25';
    const template = 'Hello [name], age [age].\n';
    
    fs.readFileSync.mockImplementation((filePath) => {
      if (filePath === 'data.csv') return csvContent;
      if (filePath === 'template.txt') return template;
      throw new Error('File not found');
    });

    await generate({
      csvPath: 'data.csv',
      templatePath: 'template.txt',
      outputPath: 'output.txt',
      hasHeaders: true
    });

    expect(fs.writeFileSync).toHaveBeenCalledWith(
      'output.txt',
      'Hello Alice, age 30.\nHello Bob, age 25.\n',
      'utf-8'
    );
  });

  test('generates output without headers', async () => {
    const csvContent = 'Alice,30\nBob,25';
    const template = 'Hello [0], age [1].\n';
    
    fs.readFileSync.mockImplementation((filePath) => {
      if (filePath === 'data.csv') return csvContent;
      if (filePath === 'template.txt') return template;
      throw new Error('File not found');
    });

    await generate({
      csvPath: 'data.csv',
      templatePath: 'template.txt',
      outputPath: 'output.txt',
      hasHeaders: false
    });

    expect(fs.writeFileSync).toHaveBeenCalledWith(
      'output.txt',
      'Hello Alice, age 30.\nHello Bob, age 25.\n',
      'utf-8'
    );
  });

  test('applies default values', async () => {
    const csvContent = 'name,age\nAlice,\nBob,25';
    const template = 'Hello [name], age [age].\n';
    
    fs.readFileSync.mockImplementation((filePath) => {
      if (filePath === 'data.csv') return csvContent;
      if (filePath === 'template.txt') return template;
      throw new Error('File not found');
    });

    await generate({
      csvPath: 'data.csv',
      templatePath: 'template.txt',
      outputPath: 'output.txt',
      hasHeaders: true,
      defaults: { age: 'Unknown' }
    });

    expect(fs.writeFileSync).toHaveBeenCalledWith(
      'output.txt',
      'Hello Alice, age Unknown.\nHello Bob, age 25.\n',
      'utf-8'
    );
  });

  test('throws error for missing required parameters', async () => {
    await expect(generate({})).rejects.toThrow(
      'csvPath, templatePath, and outputPath are required'
    );
  });

  test('throws error for empty CSV', async () => {
    fs.readFileSync.mockImplementation((filePath) => {
      if (filePath === 'data.csv') return '';
      if (filePath === 'template.txt') return 'Hello [name]';
      throw new Error('File not found');
    });

    await expect(generate({
      csvPath: 'data.csv',
      templatePath: 'template.txt',
      outputPath: 'output.txt'
    })).rejects.toThrow('CSV file is empty');
  });

  test('handles complex CSV with quotes and escapes', async () => {
    const csvContent = 'name,quote\nAlice,"She said ""Hi"""\nBob,"Hello, World"';
    const template = '[name]: [quote]\n';
    
    fs.readFileSync.mockImplementation((filePath) => {
      if (filePath === 'data.csv') return csvContent;
      if (filePath === 'template.txt') return template;
      throw new Error('File not found');
    });

    await generate({
      csvPath: 'data.csv',
      templatePath: 'template.txt',
      outputPath: 'output.txt',
      hasHeaders: true
    });

    expect(fs.writeFileSync).toHaveBeenCalledWith(
      'output.txt',
      'Alice: She said "Hi"\nBob: Hello, World\n',
      'utf-8'
    );
  });
});

// Note: CLI tests execute code in a separate Node process via execSync.
// Jest's coverage tracking cannot see into spawned processes, so lines 227
// and 268-283 (printUsage and CLI execution block) show as uncovered despite
// being tested. This is a known limitation of CLI testing with Jest.
describe('CLI', () => {
  const testDir = path.join(__dirname, 'test-temp');
  const csvFile = path.join(testDir, 'test.csv');
  const templateFile = path.join(testDir, 'template.txt');
  const outputFile = path.join(testDir, 'output.txt');

  beforeAll(() => {
    // Unmock fs for CLI tests - we need real file operations
    jest.unmock('fs');
    // Require the real fs module
    const realFs = jest.requireActual('fs');
    
    // Create test directory if it doesn't exist
    if (!realFs.existsSync(testDir)) {
      realFs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterAll(() => {
    // Clean up test directory
    const realFs = jest.requireActual('fs');
    if (realFs.existsSync(testDir)) {
      realFs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    // Clear any existing test files
    const realFs = jest.requireActual('fs');
    [csvFile, templateFile, outputFile].forEach(file => {
      if (realFs.existsSync(file)) {
        realFs.unlinkSync(file);
      }
    });
  });

  test('displays help with --help flag', () => {
    const output = execSync('node index.js --help', { encoding: 'utf-8' });
    
    expect(output).toContain('CSV Templater');
    expect(output).toContain('Usage:');
    expect(output).toContain('--headers');
    expect(output).toContain('--no-headers');
    expect(output).toContain('--default');
  });

  test('displays help with -h flag', () => {
    const output = execSync('node index.js -h', { encoding: 'utf-8' });
    
    expect(output).toContain('CSV Templater');
    expect(output).toContain('Usage:');
  });

  test('displays help with no arguments', () => {
    const output = execSync('node index.js', { encoding: 'utf-8' });
    
    expect(output).toContain('CSV Templater');
    expect(output).toContain('Usage:');
  });

  test('processes CSV with positional arguments', () => {
    // Create test files
    const realFs = jest.requireActual('fs');
    realFs.writeFileSync(csvFile, 'name,age\nAlice,30\nBob,25', 'utf-8');
    realFs.writeFileSync(templateFile, 'Hello [name], age [age].\n', 'utf-8');

    const output = execSync(
      `node index.js "${csvFile}" "${templateFile}" "${outputFile}"`,
      { encoding: 'utf-8' }
    );

    expect(output).toContain('Successfully generated');
    expect(realFs.existsSync(outputFile)).toBe(true);
    
    const result = realFs.readFileSync(outputFile, 'utf-8');
    expect(result).toBe('Hello Alice, age 30.\nHello Bob, age 25.\n');
  });

  test('processes CSV with named arguments', () => {
    const realFs = jest.requireActual('fs');
    realFs.writeFileSync(csvFile, 'name,age\nAlice,30\nBob,25', 'utf-8');
    realFs.writeFileSync(templateFile, 'Hello [name], age [age].\n', 'utf-8');

    const output = execSync(
      `node index.js --csv "${csvFile}" --template "${templateFile}" --output "${outputFile}"`,
      { encoding: 'utf-8' }
    );

    expect(output).toContain('Successfully generated');
    expect(realFs.existsSync(outputFile)).toBe(true);
  });

  test('processes CSV with --no-headers flag', () => {
    const realFs = jest.requireActual('fs');
    realFs.writeFileSync(csvFile, 'Alice,30\nBob,25', 'utf-8');
    realFs.writeFileSync(templateFile, 'Hello [0], age [1].\n', 'utf-8');

    execSync(
      `node index.js "${csvFile}" "${templateFile}" "${outputFile}" --no-headers`,
      { encoding: 'utf-8' }
    );

    const result = realFs.readFileSync(outputFile, 'utf-8');
    expect(result).toBe('Hello Alice, age 30.\nHello Bob, age 25.\n');
  });

  test('processes CSV with default values', () => {
    const realFs = jest.requireActual('fs');
    realFs.writeFileSync(csvFile, 'name,age\nAlice,\nBob,25', 'utf-8');
    realFs.writeFileSync(templateFile, 'Hello [name], age [age].\n', 'utf-8');

    execSync(
      `node index.js "${csvFile}" "${templateFile}" "${outputFile}" --default age=Unknown`,
      { encoding: 'utf-8' }
    );

    const result = realFs.readFileSync(outputFile, 'utf-8');
    expect(result).toBe('Hello Alice, age Unknown.\nHello Bob, age 25.\n');
  });

  test('handles errors gracefully', () => {
    try {
      execSync(
        `node index.js "nonexistent.csv" "${templateFile}" "${outputFile}"`,
        { encoding: 'utf-8', stdio: 'pipe' }
      );
      fail('Should have thrown an error');
    } catch (error) {
      expect(error.status).toBe(1);
      expect(error.stderr.toString()).toContain('Error:');
    }
  });
});