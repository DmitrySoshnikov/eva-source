/**
 * Eva programming language.
 *
 * AST interpreter.
 *
 * Course info: http://dmitrysoshnikov.com/courses/essentials-of-interpretation/
 *
 * (C) 2018-present Dmitry Soshnikov <dmitry.soshnikov@gmail.com>
 */

const Environment = require('./Environment');
const Transformer = require('./transform/Transformer');
const evaParser = require('./parser/evaParser');

const fs = require('fs');

/**
 * Eva interpreter.
 */
class Eva {
  /**
   * Creates an Eva instance with the global environment.
   */
  constructor(global = GlobalEnvironment) {
    this.global = global;
    this._transformer = new Transformer();
  }

  /**
   * Evaluates global code wrapping into a block.
   */
  evalGlobal(exp) {
    return this._evalBody(exp, this.global);
  }

  /**
   * Evaluates an expression in the given environment.
   */
  eval(exp, env = this.global) {

    // --------------------------------------------
    // Self-evaluating expressions:

    if (this._isNumber(exp)) {
      // Implement here: see Lecture 5
      return exp;
    }

    if (this._isString(exp)) {
      // Implement here: see Lecture 5
      return exp.slice(1,-1);
    }

    // --------------------------------------------
    // Block: sequence of expressions

    if (exp[0] === 'begin') {
      const blockEnv = new Environment({}, env);
      return this._evalBlock(exp, blockEnv);
    }

    // --------------------------------------------
    // Variable declaration: (var foo 10)

    if (exp[0] === 'var') {
      // Implement here: see Lecture 6
      const [_, name, value] = exp;
      return env.define(name, this.eval(value, env));
    }

    // --------------------------------------------
    // Variable update: (set foo 10)

    if (exp[0] === 'set') {
      // Implement here: see Lectures 6 and 15
      const [_, ref, value] = exp;

      if(ref[0] === 'prop'){
        const [_tag, instance, propName] = ref;
        const instanceEnv = this.eval(instance, env);

        return instanceEnv.define( //directly installs the variable in the environment record
          propName,
          this.eval(value, env),
        );
      }

      return env.assign(ref, this.eval(value, env));
    }

    // --------------------------------------------
    // Variable access: foo

    if (this._isVariableName(exp)) {
      // Implement here: see Lecture 6
      return env.lookup(exp);
    }

    // --------------------------------------------
    // if-expression:
    /**
     *  (if <condition>
     *      <consequent>
     *      <alternate>)
     */

    if (exp[0] === 'if') {
      // Implement here: see Lecture 8
      const [_tag, condition, consequent, alternate] = exp;

      if(this.eval(condition, env)){
        return this.eval(consequent, env);
      }

      return this.eval(alternate, env);
    }

    // --------------------------------------------
    // while-expression:
    /**
     *  (while <condition>
     *         <body>)
     */

    if (exp[0] === 'while') {
      // Implement here: see Lecture 8
      const [_tag, condition, body] = exp;
      let result;
      while(this.eval(condition, env)){
        result = this.eval(body, env);
      }
      return result;
    }

    // --------------------------------------------
    // Function declaration: (def square (x) (* x x))
    //
    // Syntactic sugar for: (var square (lambda (x) (* x x)))

    if (exp[0] === 'def') {
      // Implement here: see Lectures 11, 12
      //const [_tag, name, params, body] = exp;

      // const fn= {
      //   params,
      //   body,
      //   env
      // };

      //JIT-transpile to a variable declaration
      const varExp = this._transformer
                         .transformDefToVarLambda(exp);

      //return env.define(name, fn);
      return this.eval(varExp, env);
    }

    // --------------------------------------------
    // Switch-expression: (switch (cond1, block1) ... )
    //
    // Syntactic sugar for nested if-expressions

    if (exp[0] === 'switch') {
      // Implement here: see Lecture 14
      const ifExp = this._transformer
                        .transformSwitchToIf(exp);
      return this.eval(ifExp, env);
    }

    // --------------------------------------------
    // For-loop: (for init condition modifier body )
    //
    // Syntactic sugar for: (begin init (while condition (begin body modifier)))

    if (exp[0] === 'for') {
      // Implement here: see Lecture 14
      const whileExp = this._transformer
                           .transformForToWhile(exp);
      return this.eval(whileExp, env);
    }

    // --------------------------------------------
    // Increment: (++ foo)
    //
    // Syntactic sugar for: (set foo (+ foo 1))

    if (exp[0] === '++') {
      // Implement here: see Lecture 14
      const incExp = this._transformer
                         .transformIncToSet(exp);
      return this.eval(incExp, env);
    }

    // --------------------------------------------
    // Decrement: (-- foo)
    //
    // Syntactic sugar for: (set foo (- foo 1))

    if (exp[0] === '--') {
      // Implement here: see Lecture 14
      const decExp = this._transformer
                         .transformDecToSet(exp);
      return this.eval(decExp, env);
    }

    // --------------------------------------------
    // Increment: (+= foo inc)
    //
    // Syntactic sugar for: (set foo (+ foo inc))

    if (exp[0] === '+=') {
      // Implement here: see Lecture 14
      const incValExp = this._transformer
                            .transformIncValToSet(exp);
      return this.eval(incValExp, env);
    }

    // --------------------------------------------
    // Decrement: (-= foo dec)
    //
    // Syntactic sugar for: (set foo (- foo dec))

    if (exp[0] === '-=') {
      // Implement here: see Lecture 14
      const decValExp = this._transformer
                            .transformDecValToSet(exp);
      return this.eval(decValExp, env);
    }

    // --------------------------------------------
    // Lambda function: (lambda (x) (* x x))

    if (exp[0] === 'lambda') {
      // Implement here: see Lecture 12
      const [_tag, params, body] = exp;

      return {
        params,
        body,
        env //Closure
      };
    }

    // --------------------------------------------
    // Class declaration: (class <Name> <Parent> <Body>)

    if (exp[0] === 'class') {
      // Implement here: see Lecture 15
      const [_tag, name, parent, body] =exp;

      //A class is an environment -- a storage of methods,
      //and shared properties

      const parentEnv = this.eval(parent, env) || env;
      const classEnv = new Environment({}, parentEnv);

      //Body is evaluated in the class environment.
      this._evalBody(body, classEnv);

      return env.define(name, classEnv);
    }

    // --------------------------------------------
    // Super expressions: (super <ClassName>)

    if (exp[0] === 'super') {
      // Implement here: see Lecture 16

      //returns the parent component of the class environment
      const [_tag, className] = exp;
      return this.eval(className, env).parent;
    }

    // --------------------------------------------
    // Class instantiation: (new <Class> <Arguments>...)

    if (exp[0] === 'new') {
      // Implement here: see Lecture 15
      const classEnv = this.eval(exp[1], env);

      //An instance of a class is an environment !
      //The `parent` component of the instance environment
      //is set to its class.

      const instanceEnv = new Environment({}, classEnv); // self or this reference

      const args = exp        //Arguments
                  .slice(2)
                  .map(arg => this.eval(arg, env));

      this._callUserDefinedFunction(
        classEnv.lookup('constructor'),
        [instanceEnv, ...args],
      );

      return instanceEnv;
    }

    // --------------------------------------------
    // Property access: (prop <instance> <name>)

    if (exp[0] === 'prop') {
      // Implement here: see Lecture 15
      const [_tag, instance, name] = exp;

      const instanceEnv = this.eval(instance, env);

      return instanceEnv.lookup(name);

    }

    // --------------------------------------------
    // Module declaration: (module <name> <body>)

    if (exp[0] === 'module') {
      // Implement here: see Lecture 17
      const [_tag, name, body] = exp;

      const moduleEnv = new Environment({}, env);

      this._evalBlock(body, moduleEnv); //serve as a container for all properties and variables defined in this env

      return env.define(name, moduleEnv);
    }

    // --------------------------------------------
    // Module import: (import <name>)
    // (import (export1, export2, ...) <name>)

    if (exp[0] === 'import') {
      // Implement here: see Lecture 17
      const [_tag, name] = exp;

      const moduleSrc = fs.readFileSync(
        `${__dirname}/modules/${name}.eva`,
        'utf-8',
      );

      const body = evaParser.parse(`(begin ${moduleSrc})`); //makes easy to use eval function

      const moduleExp = ['module', name, body];

      return this.eval(moduleExp, this.global);

      //TODO:
      // implement:
      // cache layer: if the module is already loaded, then return the module instance right away 
      // named imports: (import (abs, square) Math)
    }

    //TODO:
    //module exports: (exports (abs, square)) : create an env for export and attach it from the module env
    //inline exports: (export (def square (x) (* x x)))


    // --------------------------------------------
    // Function calls:
    //
    // (print "Hello World")
    // (+ x 5)
    // (> foo bar)

    if (Array.isArray(exp)) {

      const fn = this.eval(exp[0], env);

      const args = exp
        .slice(1)
        .map(arg => this.eval(arg, env));

      // 1. Native function:

      // See Lecture 10

      if (typeof fn === 'function') {
        return fn(...args);
      }

      // 2. User-defined function:

      return this._callUserDefinedFunction(fn, args);
    }


    throw `Unimplemented: ${JSON.stringify(exp)}`;
  }

  _callUserDefinedFunction(fn, args) {
    // Implement here: see Lecture 11
    const activationRecord = {};

    fn.params.forEach((param, index) => {
      activationRecord[param] = args[index];
    });

    const activationEnv = new Environment(
      activationRecord,
      fn.env //static scope. if it was just "env", it would be dynamic scope
    );

    return this._evalBody(fn.body, activationEnv);
  }

  _evalBody(body, env) {
    if (body[0] === 'begin') {
      return this._evalBlock(body, env);
    }
    return this.eval(body, env);
  }

  _evalBlock(block, env) {
    // Implement here: see Lecture 7
    let result;
    const [_tag, ...expressions] = block;
    expressions.forEach(exp => {
      result = this.eval(exp, env);
    })
    return result;
  }

  _isNumber(exp) {
    return typeof exp === 'number';
  }

  _isString(exp) {
    return typeof exp === 'string' && exp[0] === '"' && exp.slice(-1) === '"';
  }

  _isVariableName(exp) {
    return typeof exp === 'string' && /^[+\-*/<>=a-zA-Z0-9_]+$/.test(exp);
  }
}

/**
 * Default Global Environment.
 */
const GlobalEnvironment = new Environment({
  null: null,

  true: true,
  false: false,

  VERSION: '0.1',

  // Operators:

  '+'(op1, op2) {
    return op1 + op2;
  },

  '*'(op1, op2) {
    return op1 * op2;
  },

  '-'(op1, op2 = null) {
    if (op2 == null) {
      return -op1;
    }
    return op1 - op2;
  },

  '/'(op1, op2) {
    return op1 / op2;
  },

  // Comparison:

  '>'(op1, op2) {
    return op1 > op2;
  },

  '<'(op1, op2) {
    return op1 < op2;
  },

  '>='(op1, op2) {
    return op1 >= op2;
  },

  '<='(op1, op2) {
    return op1 <= op2;
  },

  '='(op1, op2) {
    return op1 === op2;
  },

  // Console output:

  print(...args) {
    console.log(...args);
  },
});


module.exports = Eva;