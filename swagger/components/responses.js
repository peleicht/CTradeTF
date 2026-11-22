"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InternalServerError = exports.BadRequest = exports.EmptySuccess = void 0;
exports.EmptySuccess = {
    description: "Success.",
    content: {
        "application/json": {
            example: null,
        },
    },
};
exports.BadRequest = {
    description: "Bad request. The request payload is invalid.",
    content: {
        "application/json": {
            example: {
                error: "Validation error.",
            },
        },
    },
};
exports.InternalServerError = {
    description: "Internal server error. Something went wrong on the server side.",
    content: {
        "application/json": {
            example: {
                error: "Internal Server Error",
            },
        },
    },
};
