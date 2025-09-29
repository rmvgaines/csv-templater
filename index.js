#!/usr/bin/env node
"use strict";

/**
 * CSV Templater
 * 
 * Generates text documents by applying CSV data to a template file.
 * Can be used as a module or run from the command line.
 * 
 * @module csv-templater
 */

const fs = require('fs');

/**
 * Options for generating documents from CSV and template
 * @typedef {Object} GeneratorOptions
 * @property {string} csvPath - Path to the CSV file
 * @property {string} templatePath - Path to the template file
 * @property {string} outputPath - Path where the output file will be written
 * @property {boolean} [hasHeaders=true] - Whether the first row contains column names
 * @property {Object.<string, string>} [defaults={}] - Default values for columns when empty
 */

/**
 * Parses a CSV file into an array of rows
 * @param {string} csvContent - The CSV file content as a string
 * @returns {string[][]} Array of rows, where each row is an array of values
 */
function parseCSV(csvContent) {
  const rows = [];
  let currentRow = [];
  let currentValue = '';
  let insideQuotes = false;

  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i];
    const nextChar = csvContent[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped quote
        currentValue += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      // End of value
      currentRow.push(currentValue);
      currentValue = '';
    } else if ((char === '\n' || char === '\r') && !insideQuotes) {
      // End of row
      if (char === '\r' && nextChar === '\n') {
        i++; // Skip \n in \r\n
      }
      if (currentValue || currentRow.length > 0) {
        currentRow.push(currentValue);
        rows.push(currentRow);
        currentRow = [];
        currentValue = '';
      }
    } else {
      currentValue += char;
    }
  }

  // Add last value and row if exists
  if (currentValue || currentRow.length > 0) {
    currentRow.push(currentValue);
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Replaces placeholders in template with values from a CSV row
 * @param {string} template - The template string with [placeholders]
 * @param {string[]} row - Array of values from CSV row
 * @param {string[]} [headers] - Array of column names (if hasHeaders is true)
 * @param {Object.<string, string>} [defaults={}] - Default values for empty columns
 * @returns {string} The template with placeholders replaced
 */
function applyTemplate(template, row, headers, defaults = {}) {
  let result = template;
  
  // Replace escaped brackets first (temporarily)
  result = result.replace(/\\\[/g, '\x00LEFTBRACKET\x00');
  result = result.replace(/\\\]/g, '\x00RIGHTBRACKET\x00');

  // Replace placeholders
  result = result.replace(/\[([^\]]+)\]/g, (match, placeholder) => {
    placeholder = placeholder.trim();
    let value = '';

    // Try to find value by header name or column index
    if (headers) {
      const headerIndex = headers.findIndex(h => h.trim() === placeholder);
      if (headerIndex !== -1) {
        value = row[headerIndex] || '';
      }
    }
    
    // Try as numeric index if not found by header
    if (!value && !isNaN(placeholder)) {
      const index = parseInt(placeholder);
      value = row[index] || '';
    }

    // Trim the value and apply default if empty
    value = value.trim();
    if (!value && defaults[placeholder]) {
      value = defaults[placeholder];
    }

    return value;
  });

  // Restore escaped brackets
  result = result.replace(/\x00LEFTBRACKET\x00/g, '[');
  result = result.replace(/\x00RIGHTBRACKET\x00/g, ']');

  return result;
}

/**
 * Main function to generate document from CSV and template
 * @param {GeneratorOptions} options - Configuration options
 * @returns {Promise<void>}
 * @throws {Error} If files cannot be read or written
 */
async function generate(options) {
  const {
    csvPath,
    templatePath,
    outputPath,
    hasHeaders = true,
    defaults = {}
  } = options;

  // Validate required parameters
  if (!csvPath || !templatePath || !outputPath) {
    throw new Error('csvPath, templatePath, and outputPath are required');
  }

  // Read files
  const csvContent = fs.readFileSync(csvPath, 'utf-8');
  const template = fs.readFileSync(templatePath, 'utf-8');

  // Parse CSV
  const rows = parseCSV(csvContent);
  
  if (rows.length === 0) {
    throw new Error('CSV file is empty');
  }

  // Extract headers if present
  let headers = null;
  let dataRows = rows;
  
  if (hasHeaders) {
    headers = rows[0];
    dataRows = rows.slice(1);
  }

  // Generate output by applying template to each row
  const outputParts = dataRows.map(row => 
    applyTemplate(template, row, headers, defaults)
  );

  const output = outputParts.join('');

  // Write output file
  fs.writeFileSync(outputPath, output, 'utf-8');
}

/**
 * Parses command-line arguments
 * @param {string[]} args - Command-line arguments (typically process.argv.slice(2))
 * @returns {GeneratorOptions} Parsed options object
 */
function parseArgs(args) {
  const options = {
    defaults: {}
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '--csv' && args[i + 1]) {
      options.csvPath = args[++i];
    } else if (arg === '--template' && args[i + 1]) {
      options.templatePath = args[++i];
    } else if (arg === '--output' && args[i + 1]) {
      options.outputPath = args[++i];
    } else if (arg === '--no-headers') {
      options.hasHeaders = false;
    } else if (arg === '--headers') {
      options.hasHeaders = true;
    } else if (arg === '--default' && args[i + 1]) {
      const defaultArg = args[++i];
      const [key, value] = defaultArg.split('=');
      if (key && value !== undefined) {
        options.defaults[key] = value;
      }
    } else if (!arg.startsWith('--')) {
      // Positional arguments: csv, template, output
      if (!options.csvPath) {
        options.csvPath = arg;
      } else if (!options.templatePath) {
        options.templatePath = arg;
      } else if (!options.outputPath) {
        options.outputPath = arg;
      }
    }
  }

  return options;
}

/**
 * Prints usage information to console
 */
function printUsage() {
  console.log(`
CSV Templater

Usage:
  node index.js <csvPath> <templatePath> <outputPath> [options]
  node index.js --csv <path> --template <path> --output <path> [options]

Arguments:
  csvPath       Path to the CSV file
  templatePath  Path to the template file
  outputPath    Path for the output file

Options:
  --headers         First row contains column names (default)
  --no-headers      First row does not contain column names
  --default KEY=VAL Set default value for a column when empty

Template Format:
  Use [ColumnName] or [0] for column placeholders
  Escape brackets with backslash: \\[ and \\]

Examples:
  node index.js data.csv template.txt output.txt
  node index.js data.csv template.txt output.txt --no-headers
  node index.js data.csv template.txt output.txt --default Name=Unknown --default Age=0

Module Usage:
  const csvTemplater = require('csv-templater');
  
  await csvTemplater.generate({
    csvPath: 'data.csv',
    templatePath: 'template.txt',
    outputPath: 'output.txt',
    hasHeaders: true,
    defaults: { Name: 'Unknown', Age: '0' }
  });
`);
}

// CLI execution
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    process.exit(0);
  }

  const options = parseArgs(args);
  
  generate(options)
    .then(() => {
      console.log(`Successfully generated ${options.outputPath}`);
    })
    .catch(err => {
      console.error('Error:', err.message);
      process.exit(1);
    });
}

// Module exports
module.exports = {
  generate,
  parseCSV,
  applyTemplate,
  parseArgs
};