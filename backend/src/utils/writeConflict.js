// Never replay a write whose commit may already have succeeded.
function isWriteConflict(error) {
  return !error.hasErrorLabel?.("UnknownTransactionCommitResult") &&
    (error.code === 112 || error.hasErrorLabel?.("TransientTransactionError"));
}

module.exports = isWriteConflict;
