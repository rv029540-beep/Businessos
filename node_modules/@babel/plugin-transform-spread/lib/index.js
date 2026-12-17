import { declare } from '@babel/helper-plugin-utils';
import { skipTransparentExprWrappers } from '@babel/helper-skip-transparent-expression-wrappers';
import { template, types } from '@babel/core';

const index = declare((api, options) => {
  api.assertVersion("^7.0.0-0 || ^8.0.0");
  if ("loose" in options) {
    console.warn("@babel/plugin-transform-spread: The 'loose' option has been deprecated, " + "use the `iterableIsArray` assumption instead (https://babeljs.io/assumptions).");
  }
  const iterableIsArray = api.assumption("iterableIsArray") ?? options.loose;
  const arrayLikeIsIterable = options.allowArrayLike ?? api.assumption("arrayLikeIsIterable");
  function mayHaveHoles(init) {
    if (types.isArrayExpression(init)) return init.elements.includes(null);
    return (types.isCallExpression(init) || types.isNewExpression(init)) && types.isIdentifier(init.callee, {
      name: "Array"
    }) && init.arguments.length === 1;
  }
  function isWrittenThrough(ref) {
    const member = ref.parentPath;
    if (!member?.isMemberExpression({
      object: ref.node
    })) return false;
    if (!member.node.computed && !types.isIdentifier(member.node.property, {
      name: "length"
    })) {
      return false;
    }
    const {
      parent
    } = member;
    return !types.isReferenced(member.node, parent, member.parentPath.parent) || types.isUpdateExpression(parent) || types.isUnaryExpression(parent, {
      operator: "delete"
    }) || types.isForXStatement(parent, {
      left: member.node
    });
  }
  function isConstantArray(node, scope) {
    if (!types.isIdentifier(node)) return false;
    const binding = scope.getBinding(node.name);
    return Boolean(binding?.constant && binding.path.isGenericType("Array"));
  }
  const buildRestLoop = template.statement(`
    for (var LEN = arguments.length, ARRAY = new Array(ARRAY_LEN), KEY = START;
         KEY < LEN;
         KEY++) {
      ARRAY[ARRAY_KEY] = arguments[KEY];
    }
  `);
  function isRestLoop(loop, array) {
    if (!types.isForStatement(loop) || !types.isVariableDeclaration(loop.init)) {
      return false;
    }
    const [len, arr, key] = loop.init.declarations;
    if (arr?.id !== array || !types.isIdentifier(len?.id) || !types.isIdentifier(key?.id) || !types.isNumericLiteral(key.init)) {
      return false;
    }
    const start = key.init;
    const LEN = len.id;
    const KEY = key.id;
    const expected = buildRestLoop({
      LEN: types.cloneNode(LEN),
      ARRAY: types.cloneNode(array),
      KEY: types.cloneNode(KEY),
      START: types.cloneNode(start),
      ARRAY_LEN: start.value ? types.conditionalExpression(types.binaryExpression(">", types.cloneNode(LEN), types.cloneNode(start)), types.binaryExpression("-", types.cloneNode(LEN), types.cloneNode(start)), types.numericLiteral(0)) : types.cloneNode(LEN),
      ARRAY_KEY: start.value ? types.binaryExpression("-", types.cloneNode(KEY), types.cloneNode(start)) : types.cloneNode(KEY)
    });
    return types.isNodesEquivalent(loop, expected);
  }
  function isDenseConstantArray(node, scope) {
    if (!isConstantArray(node, scope)) return false;
    const binding = scope.getBinding(node.name);
    const loop = binding.path.parentPath?.parentPath;
    if (loop && isRestLoop(loop.node, binding.identifier)) {
      return binding.referencePaths.every(ref => loop.isAncestor(ref) || !isWrittenThrough(ref));
    }
    return !(binding.path.isVariableDeclarator() && mayHaveHoles(binding.path.node.init)) && !binding.referencePaths.some(isWrittenThrough);
  }
  function isPureElement(prop, scope) {
    if (prop === null) return true;
    if (types.isSpreadElement(prop)) {
      const {
        argument
      } = prop;
      return Boolean(iterableIsArray && scope.isPure(argument)) || isConstantArray(argument, scope) || types.isArrayExpression(argument) && scope.isPure(argument);
    }
    return scope.isPure(prop);
  }
  function getSpreadLiteral(spread, scope, hasLaterSideEffects, inArray) {
    if (iterableIsArray && !types.isIdentifier(spread.argument, {
      name: "arguments"
    })) {
      if (hasLaterSideEffects && !types.isArrayExpression(spread.argument)) {
        return types.callExpression(types.memberExpression(spread.argument, types.identifier("slice")), []);
      }
      return spread.argument;
    } else {
      const node = spread.argument;
      if (inArray ? isDenseConstantArray(node, scope) : isConstantArray(node, scope)) {
        if (!hasLaterSideEffects) return node;
        return types.callExpression(scope.path.hub.addHelper("toConsumableArray"), [node]);
      }
      if (types.isArrayExpression(node)) {
        return node;
      }
      if (types.isIdentifier(node, {
        name: "arguments"
      })) {
        return template.expression.ast`
          Array.prototype.slice.call(${node})
        `;
      }
      const args = [node];
      let helperName = "toConsumableArray";
      if (arrayLikeIsIterable) {
        args.unshift(scope.path.hub.addHelper(helperName));
        helperName = "maybeArrayLike";
      }
      return types.callExpression(scope.path.hub.addHelper(helperName), args);
    }
  }
  function hasSpread(nodes) {
    for (let i = 0; i < nodes.length; i++) {
      if (types.isSpreadElement(nodes[i])) {
        return true;
      }
    }
    return false;
  }
  function push(_props, nodes) {
    if (!_props.length) return _props;
    nodes.push(types.arrayExpression(_props));
    return [];
  }
  function build(props, scope, inArray) {
    const nodes = [];
    let _props = [];
    let lastImpureIndex = -1;
    for (let i = props.length - 1; i >= 0; i--) {
      if (!isPureElement(props[i], scope)) {
        lastImpureIndex = i;
        break;
      }
    }
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (types.isSpreadElement(prop)) {
        _props = push(_props, nodes);
        const spreadLiteral = getSpreadLiteral(prop, scope, i < lastImpureIndex, inArray);
        if (types.isArrayExpression(spreadLiteral)) {
          spreadLiteral.elements = spreadLiteral.elements.map(el => el ?? types.buildUndefinedNode());
        }
        nodes.push(spreadLiteral);
      } else {
        _props.push(prop);
      }
    }
    push(_props, nodes);
    return nodes;
  }
  return {
    name: "transform-spread",
    visitor: {
      ArrayExpression(path) {
        const {
          node,
          scope
        } = path;
        const elements = node.elements;
        if (!hasSpread(elements)) return;
        const nodes = build(elements, scope, true);
        let first = nodes[0];
        if (nodes.length === 1 && first !== elements[0].argument) {
          path.replaceWith(first);
          return;
        }
        if (!types.isArrayExpression(first)) {
          first = types.arrayExpression([]);
        } else {
          nodes.shift();
        }
        path.replaceWith(types.callExpression(types.memberExpression(first, types.identifier("concat")), nodes));
      },
      CallExpression(path) {
        const {
          node,
          scope
        } = path;
        const args = node.arguments;
        if (!hasSpread(args)) return;
        const calleePath = skipTransparentExprWrappers(path.get("callee"));
        if (calleePath.isSuper()) {
          throw path.buildCodeFrameError("It's not possible to compile spread arguments in `super()` without compiling classes.\n" + "Please add '@babel/plugin-transform-classes' to your Babel configuration.");
        }
        let contextLiteral = types.buildUndefinedNode();
        node.arguments = [];
        let nodes;
        if (args.length === 1 && types.isIdentifier(args[0].argument, {
          name: "arguments"
        })) {
          nodes = [args[0].argument];
        } else {
          nodes = build(args, scope, false);
        }
        const first = nodes.shift();
        if (nodes.length) {
          node.arguments.push(types.callExpression(types.memberExpression(first, types.identifier("concat")), nodes));
        } else {
          node.arguments.push(first);
        }
        const callee = calleePath.node;
        if (types.isMemberExpression(callee)) {
          const temp = scope.maybeGenerateMemoised(callee.object);
          if (temp) {
            callee.object = types.assignmentExpression("=", temp, callee.object);
            contextLiteral = temp;
          } else {
            contextLiteral = types.cloneNode(callee.object);
          }
        }
        if (types.isSuper(contextLiteral)) {
          contextLiteral = types.thisExpression();
        }
        const isPureArg = arg => types.isIdentifier(arg, {
          name: "arguments"
        }) || scope.isPure(arg);
        if (args.every(arg => types.isSpreadElement(arg) ? isPureArg(arg.argument) : isPureArg(arg)) || !this.availableHelper("callSpread")) {
          node.callee = types.memberExpression(node.callee, types.identifier("apply"));
          node.arguments.unshift(types.cloneNode(contextLiteral));
        } else {
          node.arguments.unshift(node.callee, types.cloneNode(contextLiteral));
          node.callee = this.addHelper("callSpread");
        }
      },
      NewExpression(path) {
        const {
          node,
          scope
        } = path;
        if (!hasSpread(node.arguments)) return;
        const nodes = build(node.arguments, scope, false);
        const first = nodes.shift();
        let args;
        if (nodes.length) {
          args = types.callExpression(types.memberExpression(first, types.identifier("concat")), nodes);
        } else {
          args = first;
        }
        path.replaceWith(types.callExpression(path.hub.addHelper("construct"), [node.callee, args]));
      }
    }
  };
});

export { index as default };
