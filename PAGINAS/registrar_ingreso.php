<?php
include "conexion.php";

$documento = $_POST['documento'];

$validar = $conexion->query("
SELECT * FROM asistencias 
WHERE documento='$documento' AND salida IS NULL
");

if($validar->num_rows == 0){
    $conexion->query("
    INSERT INTO asistencias(documento, ingreso) 
    VALUES('$documento', NOW())
    ");

    echo "<script>
        alert('Ingreso registrado exitosamente');
        window.location='mock_actividad.html';
    </script>";
}else{
    echo "<script>
        alert('Este aprendiz ya tiene un ingreso pendiente sin salida');
        window.location='mock_actividad.html';
    </script>";
}
?>
