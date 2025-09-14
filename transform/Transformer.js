/**
 * AST Transformer.
 *
 * Course info: http://dmitrysoshnikov.com/courses/essentials-of-interpretation/
 *
 * (C) 2018-present Dmitry Soshnikov <dmitry.soshnikov@gmail.com>
 */

class Transformer {

  /**
   * Translates `def`-expression (function declaration)
   * into a variable declaration with a lambda
   * expression.
   */
  transformDefToVarLambda(defExp) {
    const [_tag, name, params, body] = defExp;
    return ['var', name, ['lambda', params, body]];
  }

  /**
   * Transforms `switch` to nested `if`-expressions.
   */
  transformSwitchToIf(switchExp) {
    // Implement here: see Lecture 14
    const [_tag, ...cases] = switchExp;

    const ifExp = ['if', null, null, null];

    let current = ifExp;
    
    for(let i = 0; i < cases.length -1; i++){
      const [currentCond, currentBlock] = cases[i];

      current[1] = currentCond;
      current[2] = currentBlock;
      // these two will extend to index 1 and 2 if not already present

      const next = cases[i+1];
      const [nextCond, nextBlock] = next;

      current[3] = nextCond === 'else'
                 ? nextBlock
                 : ['if'];
      
      current = current[3]; //go inside the nested if
    }
    //console.log(ifExp);
    return ifExp;
  }

  /**
   * Transforms `for` to `while`
   */
  transformForToWhile(forExp) {
    // Implement here: see Lecture 14
    const [_tag, init, condition, modifier, exp] = forExp;

    const whileBody = ['begin', exp, modifier];
    const whileCond = ['while', condition, whileBody];
    const whileExp = ['begin', init, whileCond];

    return whileExp;
  }

  /**
   * Transforms `++ foo` to (set foo (+ foo 1))
   */
  transformIncToSet(incExp) {
    const [_tag, exp] = incExp;
    return ['set', exp, ['+', exp, 1]];
  }

  /**
   * Transforms `-- foo` to (set foo (- foo 1))
   */
  transformDecToSet(incExp) {
    const [_tag, exp] = incExp;
    return ['set', exp, ['-', exp, 1]];
  }

  /**
   * Transforms `+= foo val` to (set foo (+ foo val))
   */
  transformIncValToSet(incExp) {
    const [_tag, exp, val] = incExp;
    return ['set', exp, ['+', exp, val]];
  }

  /**
   * Transforms `+= foo val` to (set foo (+ foo val))
   */
  transformDecValToSet(incExp) {
    const [_tag, exp, val] = incExp;
    return ['set', exp, ['-', exp, val]];
  }

}

module.exports = Transformer;