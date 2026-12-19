// Private synchronous invocation. No public endpoint or persistent resources.
const plan = require("./planner");
exports.handler = async (event) => plan(event);
