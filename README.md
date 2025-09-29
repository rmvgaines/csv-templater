# csv-templater

Generate text documents by applying CSV data to template files. Perfect for mail merges, document generation, and batch text processing.

## Installation

```bash
npm install csv-templater
```

## Usage

### As a Module

```javascript
const csvTemplater = require('csv-templater');

await csvTemplater.generate({
  csvPath: 'data.csv',
  templatePath: 'template.txt',
  outputPath: 'output.txt',
  hasHeaders: true,
  defaults: { Name: 'Unknown', Age: '0' }
});
```

### From Command Line

```bash
# Basic usage
node index.js data.csv template.txt output.txt

# With named arguments
node index.js --csv data.csv --template template.txt --output output.txt

# Without headers (use column indices)
node index.js data.csv template.txt output.txt --no-headers

# With default values for empty columns
node index.js data.csv template.txt output.txt --default Name=Unknown --default Age=0
```

## Template Format

Templates use square brackets for placeholders that will be replaced with CSV data:

```
Hello [Name],

You are [Age] years old and live in [City].

Best regards,
The Team
```

### Placeholder Types

- **Column names**: `[Name]`, `[Email]`, `[Address]`
- **Column indices**: `[0]`, `[1]`, `[2]` (when not using headers)
- **Escaped brackets**: Use `\[` and `\]` for literal brackets

### Example

**data.csv:**
```csv
Name,Age,City
Alice,30,Boston
Bob,25,Seattle
Charlie,35,Austin
```

**template.txt:**
```
Hello [Name],

You are [Age] years old and live in [City].

---
```

**Output:**
```
Hello Alice,

You are 30 years old and live in Boston.

---
Hello Bob,

You are 25 years old and live in Seattle.

---
Hello Charlie,

You are 35 years old and live in Austin.

---
```

## API

### generate(options)

Main function to generate documents from CSV and template.

**Parameters:**

- `options` (Object)
  - `csvPath` (string) - Path to the CSV file
  - `templatePath` (string) - Path to the template file
  - `outputPath` (string) - Path where the output file will be written
  - `hasHeaders` (boolean, optional) - Whether the first row contains column names (default: `true`)
  - `defaults` (Object, optional) - Default values for columns when empty (default: `{}`)

**Returns:** Promise<void>

**Example:**

```javascript
await csvTemplater.generate({
  csvPath: './input/customers.csv',
  templatePath: './templates/email.txt',
  outputPath: './output/emails.txt',
  hasHeaders: true,
  defaults: {
    Salutation: 'Dear Customer',
    Product: 'our service'
  }
});
```

### parseCSV(csvContent)

Parses a CSV string into an array of rows.

**Parameters:**

- `csvContent` (string) - The CSV file content as a string

**Returns:** string[][] - Array of rows, where each row is an array of values

### applyTemplate(template, row, headers, defaults)

Replaces placeholders in template with values from a CSV row.

**Parameters:**

- `template` (string) - The template string with [placeholders]
- `row` (string[]) - Array of values from CSV row
- `headers` (string[], optional) - Array of column names
- `defaults` (Object, optional) - Default values for empty columns

**Returns:** string - The template with placeholders replaced

## Command Line Options

| Option | Description |
|--------|-------------|
| `--csv <path>` | Path to the CSV file |
| `--template <path>` | Path to the template file |
| `--output <path>` | Path for the output file |
| `--headers` | First row contains column names (default) |
| `--no-headers` | First row does not contain column names |
| `--default KEY=VAL` | Set default value for a column when empty |
| `--help`, `-h` | Show help information |

## Features

- ✅ Works as both a module and CLI tool
- ✅ Supports column names or numeric indices
- ✅ Handles quoted CSV fields and escaped quotes
- ✅ Escapable template brackets
- ✅ Default values for empty columns
- ✅ Robust CSV parsing for various formats
- ✅ Fully documented with JSDoc

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests with coverage
npm run coverage

# Watch mode for tests
npm run test:watch

# Lint code
npm run lint

# Generate documentation
npm run docs
```

### Test Coverage

The project maintains ~91% test coverage. The uncovered lines (227, 268-283) are CLI interface code that executes in a separate process during integration tests. Jest's coverage tracking cannot measure code executed in spawned processes, which is a known limitation of CLI testing. These lines are functionally tested through the CLI test suite.

## License

Apache-2.0

## Author

Robert M. V. Gaines (rmvgaines@rmvgaines.com)